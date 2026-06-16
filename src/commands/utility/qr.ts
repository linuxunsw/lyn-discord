import {
  AttachmentBuilder,
  ChatInputCommandInteraction,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";
import { Jimp } from "jimp";
import path from "path";
import QRCode from "qrcode";
import { unauthorisedMessage } from "../../config";
import { env } from "../../env";
import { isWhitelisted } from "../../util/permissions";
import { Command } from "../../types/command";

const LOGO_PATH = path.join(import.meta.dir, "../../assets/logo.png");

export default {
  data: new SlashCommandBuilder()
    .setName("qr")
    .setDescription("Generate a QR code from a URL")
    .addStringOption((option) =>
      option
        .setName("url")
        .setDescription("URL to encode")
        .setRequired(true),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: `This feature is only available inside of the ${env.SOCIETY_NAME} server.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (!isWhitelisted(interaction.member)) {
      await interaction.reply({
        content: unauthorisedMessage,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const url = interaction.options.getString("url", true);

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      await interaction.reply({
        content:
          "Invalid URL. Try something like `https://example.com`.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // generate qr code with highest error correction level
    const qrBuffer = await QRCode.toBuffer(parsed.toString(), {
      errorCorrectionLevel: "H",
      width: 512,
      margin: 2,
    });

    // overlay logo in the middle, 1/3 width
    const qr = await Jimp.read(qrBuffer);
    const logo = await Jimp.read(LOGO_PATH);
    logo.resize({ w: Math.floor(qr.width / 3) });
    qr.composite(
      logo,
      (qr.width - logo.width) / 2,
      (qr.height - logo.height) / 2,
    );

    const buffer = await qr.getBuffer("image/png");
    const attachment = new AttachmentBuilder(buffer, { name: "qrcode.png" });

    // reply with qr code
    await interaction.reply({
      files: [attachment],
    });
  },
} satisfies Command;