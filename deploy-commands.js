require("dotenv").config();
const { REST, Routes, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("claim")
    .setDescription("Claim a game")
    .addStringOption(option =>
      option.setName("name")
        .setDescription("Game name")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("listgames")
    .setDescription("List available games"),

  new SlashCommandBuilder()
    .setName("gamecount")
    .setDescription("Show total stored games"),

  new SlashCommandBuilder()
    .setName("claimtoggle")
    .setDescription("Enable or disable claiming"),

  new SlashCommandBuilder()
    .setName("blacklist")
    .setDescription("Blacklist a user")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("User to blacklist")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("unblacklist")
    .setDescription("Remove user from blacklist")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("User to unblacklist")
        .setRequired(true)
    )
].map(command => command.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("🔄 Registering slash commands...");

    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );

    console.log("✅ Slash commands registered!");
  } catch (error) {
    console.error(error);
  }
})();