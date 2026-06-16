const Discord = require("discord.js");
const { DisTube } = require("distube");
const { YtDlpPlugin } = require("@distube/yt-dlp");
const ffmpeg = require("@ffmpeg-installer/ffmpeg");
const ytpl = require("ytpl");
const ytDlp = require("yt-dlp-exec");
const { token } = require("./config.json");

const client = new Discord.Client({
  intents: [
    Discord.GatewayIntentBits.Guilds,
    Discord.GatewayIntentBits.GuildMessages,
    Discord.GatewayIntentBits.MessageContent,
    Discord.GatewayIntentBits.GuildVoiceStates,
  ],
});

const bulkAddGuilds = new Set();

const distube = new DisTube(client, {
  emitNewSongOnly: false,
  emitAddSongWhenCreatingQueue: true,
  emitAddListWhenCreatingQueue: false,
  plugins: [new YtDlpPlugin()],
  ffmpeg: {
    path: ffmpeg.path,
  },
});

function getYoutubeInfo(text) {
  try {
    const url = new URL(text);
    const host = url.hostname.replace("www.", "");
    const listId = url.searchParams.get("list");
    const videoId =
      host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");

    const isYoutube =
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtu.be";

    const isMix =
  !!listId &&
  (listId.startsWith("RD") || listId.startsWith("UL"));
    const isPlaylist = Boolean(listId && !isMix);

    return {
      isYoutube,
      listId,
      videoId,
      isMix,
      isPlaylist,
    };
  } catch {
    return null;
  }
}

function buildVideoUrl(idOrUrl) {
  if (!idOrUrl) return null;
  if (typeof idOrUrl === "string" && idOrUrl.startsWith("http")) {
    return idOrUrl;
  }
  return `https://www.youtube.com/watch?v=${idOrUrl}`;
}

async function addUrlsToQueue(voiceChannel, message, urls, title, typeLabel) {
  if (!urls.length) {
    return message.reply("ملقتش فيديوهات أضيفها");
  }

  bulkAddGuilds.add(message.guild.id);

  let addedCount = 0;

  for (const url of urls) {
    try {
      await distube.play(voiceChannel, url, {
        textChannel: message.channel,
        member: message.member,
      });
      addedCount += 1;
    } catch (error) {
      console.error("Queue add error:", error);
    }
  }

  bulkAddGuilds.delete(message.guild.id);

  if (addedCount === 0) {
    return message.reply(`مش عرفت أضيف أي حاجة من الـ ${typeLabel}`);
  }

  return message.channel.send(
    `تمت إضافة ${addedCount} أغنية من ${typeLabel}: ${title}`
  );
}

async function loadPlaylistUrls(playlistUrl) {
  const playlist = await ytpl(playlistUrl, { pages: 1 });

  const urls = playlist.items
    .map((item) => item.shortUrl || buildVideoUrl(item.id))
    .filter(Boolean);

  return {
    title: playlist.title || "Playlist",
    urls,
  };
}

async function loadMixUrls(mixUrl) {
  const data = await ytDlp(mixUrl, {
    dumpSingleJson: true,
    skipDownload: true,
    noWarnings: true,
    ignoreConfig: true,
    playlistEnd: 50,
  });

  const entries = Array.isArray(data.entries) ? data.entries : [];

  const urls = entries
    .map((entry) => {
      if (entry?.webpage_url) return entry.webpage_url;
      if (entry?.url?.startsWith("http")) return entry.url;
      if (entry?.id) return `https://www.youtube.com/watch?v=${entry.id}`;
      return null;
    })
    .filter(Boolean);

  return {
    title: data.title || "Mix",
    urls,
  };
}

client.once(Discord.Events.ClientReady, () => {
  console.log(`Logged in as: ${client.user.tag}`);
});

client.on(Discord.Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  if (message.content.toLowerCase() === "who is abdalla fav person") {
    return message.reply({ content: "April <3" });
  }
 if (message.content.toLowerCase() === "say dada") {
    return message.reply({ content: "dada" });
  }
   if (message.content.toLowerCase() === "say mama") {
    return message.reply({ content: "mama" });
  }
   if (message.content.toLowerCase() === "who is your mam") {
    return message.reply({ content: "April Anne Monica!" });
  }
   if (message.content.toLowerCase() === "tell mama our secret") {
    return message.reply({ content: "mama dad love you alot!!" });
  }
  if (!message.content.startsWith("!")) return;

  const args = message.content.slice(1).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();
  const query = args.join(" ").trim();

  if (command === "play") {
    const voiceChannel = message.member?.voice?.channel;

    if (!voiceChannel) {
      return message.reply("ادخل الـ Voice Channel الأول");
    }

    if (!query) {
      return message.reply("اكتبها كده: !play لينك_يوتيوب");
    }

    try {
      const youtubeInfo = getYoutubeInfo(query);

      if (youtubeInfo?.isYoutube && youtubeInfo.isMix) {
        const mixData = await loadMixUrls(query);
        return addUrlsToQueue(
          voiceChannel,
          message,
          mixData.urls,
          mixData.title,
          "الـ Mix"
        );
      }

      if (youtubeInfo?.isYoutube && youtubeInfo.isPlaylist) {
        const playlistData = await loadPlaylistUrls(query);
        return addUrlsToQueue(
          voiceChannel,
          message,
          playlistData.urls,
          playlistData.title,
          "الـ Playlist"
        );
      }

      await distube.play(voiceChannel, query, {
        textChannel: message.channel,
        member: message.member,
      });
    } catch (error) {
      console.error("Play error:", error);
      return message.reply(`مش عرفت أشغل اللينك ده: ${error.message}`);
    }
  }
if (command === "leave") {
  try {
    const queue = distube.getQueue(message);

    if (queue) {
      queue.stop(); // يوقف التشغيل ويمسح الطابور
    }

    const voiceChannel = message.guild.members.me?.voice?.channel;

    if (!voiceChannel) {
      return message.reply("أنا مش داخل أي روم صوتي");
    }

    await voiceChannel.leave();

    return message.reply("خرجت من الروم الصوتي 👋");
  } catch (error) {
    console.error(error);
    return message.reply("حصل خطأ وأنا بحاول أخرج");
  }
}
  if (command === "skip") {
    try {
      await distube.skip(message);
      return message.reply("تم التخطي");
    } catch (_error) {
      return message.reply("مفيش حاجة شغالة");
    }
  }

  if (command === "stop") {
    try {
      await distube.stop(message);
      return message.reply("تم إيقاف التشغيل");
    } catch (_error) {
      return message.reply("مفيش حاجة شغالة");
    }
  }

  if (command === "queue") {
    try {
      const queue = distube.getQueue(message);

      if (!queue || !queue.songs.length) {
        return message.reply("الطابور فاضي");
      }

      const text = queue.songs
        .slice(0, 10)
        .map((song, index) => `${index + 1}- ${song.name}`)
        .join("\n");

      return message.reply(`الطابور:\n${text}`);
    } catch (_error) {
      return message.reply("الطابور فاضي");
    }
  }
});

distube.on("playSong", (queue, song) => {
  queue.textChannel?.send(`شغلت: ${song.name}`);
});

distube.on("addSong", (queue, song) => {
  const guildId = queue.textChannel?.guildId;

  if (guildId && bulkAddGuilds.has(guildId)) {
    return;
  }

  queue.textChannel?.send(`ضفتها في الطابور: ${song.name}`);
});

distube.on("error", (error, queue) => {
  console.error("DisTube error:", error);
  queue?.textChannel?.send(`حصل خطأ أثناء التشغيل: ${error.message}`);
});

client.login(token);