require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const mongoose = require("mongoose");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// =============================
// 📦 MONGOOSE MODELS
// =============================

const gameSchema = new mongoose.Schema({
  name: String,
  username: String,
  password: String
});

const userSchema = new mongoose.Schema({
  discordId: String,
  lastClaim: Date,
  blacklisted: { type: Boolean, default: false }
});

const settingsSchema = new mongoose.Schema({
  claimEnabled: { type: Boolean, default: true }
});

const Game = mongoose.model("Game", gameSchema);
const User = mongoose.model("User", userSchema);
const Settings = mongoose.model("Settings", settingsSchema);

// =============================
// 🔌 DATABASE CONNECT
// =============================

mongoose.connect(process.env.MONGO_URI).then(async () => {
  console.log("✅ MongoDB Connected");

  let settings = await Settings.findOne();
  if (!settings) {
    await Settings.create({ claimEnabled: true });
    console.log("⚙ Settings initialized");
  }
});

// =============================
// 🤖 BOT READY
// =============================

client.once("ready", () => {
  console.log(`🚀 Logged in as ${client.user.tag}`);
});

// =============================
// 🎯 INTERACTION HANDLER
// =============================

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  // 🚫 Channel restriction
  if (interaction.channelId !== process.env.ALLOWED_CHANNEL_ID) {
    return interaction.reply({
      content: "❌ Commands only work in the specified channel.",
      ephemeral: true
    });
  }

  const command = interaction.commandName;

  // =========================
  // 🎮 CLAIM COMMAND
  // =========================
  if (command === "claim") {

    // Role check
    if (!interaction.member.roles.cache.has(process.env.ALLOWED_ROLE_ID)) {
      return interaction.reply({
        content: "❌ You are not allowed to claim.",
        ephemeral: true
      });
    }

    const user = await User.findOne({ discordId: interaction.user.id });

    // Blacklist check
    if (user?.blacklisted) {
      return interaction.reply({
        content: "🚫 You are blacklisted and cannot claim games.",
        ephemeral: true
      });
    }

    const settings = await Settings.findOne();
    if (!settings.claimEnabled) {
      return interaction.reply({
        content: "🚫 Claiming is currently disabled by admin.",
        ephemeral: true
      });
    }

    const gameName = interaction.options.getString("name");

    // Case-insensitive exact match
    const game = await Game.findOne({
      name: { $regex: new RegExp(`^${gameName}$`, "i") }
    });

    if (!game) {
      return interaction.reply({
        content: "❌ No game found with that exact name.",
        ephemeral: true
      });
    }

    const now = new Date();
    const week = 7 * 24 * 60 * 60 * 1000;

    if (user && user.lastClaim && (now - user.lastClaim < week)) {
      return interaction.reply({
        content: "⏳ You are still in 1 week cooldown.",
        ephemeral: true
      });
    }

    await User.findOneAndUpdate(
      { discordId: interaction.user.id },
      { lastClaim: now },
      { upsert: true }
    );

    return interaction.reply({
      content: `🎮 Game: ${game.name}\n👤 Username: ${game.username}\n🔑 Password: ${game.password}`,
      ephemeral: true
    });
  }

  // =========================
  // 📜 LIST GAMES
  // =========================
  if (command === "listgames") {

    if (!interaction.member.roles.cache.has(process.env.ALLOWED_ROLE_ID)) {
      return interaction.reply({
        content: "❌ You don't have permission.",
        ephemeral: true
      });
    }

    const games = await Game.find();

    if (games.length === 0) {
      return interaction.reply({
        content: "📭 No games available.",
        ephemeral: true
      });
    }

    const gameList = games.map(g => `• ${g.name}`).join("\n");

    return interaction.reply({
      content: `📜 **Available Games:**\n${gameList}`,
      ephemeral: true
    });
  }

  // =========================
  // 📊 GAME COUNT
  // =========================
  if (command === "gamecount") {

    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({
        content: "❌ Admin only command.",
        ephemeral: true
      });
    }

    const count = await Game.countDocuments();

    return interaction.reply({
      content: `📦 Total Games Stored: **${count}**`,
      ephemeral: true
    });
  }

  // =========================
  // 🔁 CLAIM TOGGLE
  // =========================
  if (command === "claimtoggle") {

    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({
        content: "❌ Admin only command.",
        ephemeral: true
      });
    }

    const settings = await Settings.findOne();
    settings.claimEnabled = !settings.claimEnabled;
    await settings.save();

    return interaction.reply({
      content: `🔁 Claim system is now: **${settings.claimEnabled ? "ENABLED" : "DISABLED"}**`
    });
  }

  // =========================
  // 🚫 BLACKLIST
  // =========================
  if (command === "blacklist") {

    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({
        content: "❌ Admin only command.",
        ephemeral: true
      });
    }

    const target = interaction.options.getUser("user");

    await User.findOneAndUpdate(
      { discordId: target.id },
      { blacklisted: true },
      { upsert: true }
    );

    return interaction.reply(`🚫 ${target.username} has been blacklisted.`);
  }

  // =========================
  // ✅ UNBLACKLIST
  // =========================
  if (command === "unblacklist") {

    if (!interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID)) {
      return interaction.reply({
        content: "❌ Admin only command.",
        ephemeral: true
      });
    }

    const target = interaction.options.getUser("user");

    await User.findOneAndUpdate(
      { discordId: target.id },
      { blacklisted: false }
    );

    return interaction.reply(`✅ ${target.username} removed from blacklist.`);
  }

});

client.login(process.env.TOKEN);