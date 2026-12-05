import { PrismaClient } from "@prisma/client";
import { normalizeVenueName } from "../src/lib/utils";

const prisma = new PrismaClient();

const SEED_CONCERTS = [
  {
    artist: {
      name: "Three Man Down",
    },
    venue: {
      name: "ร้าน Warm Up Cafe",
      district: "อำเภอเมืองเชียงใหม่",
      province: "เชียงใหม่",
    },
    eventDate: new Date("2026-12-12T21:30:00+07:00"),
    timeText: "21:30 น.",
    notes: "Live Full Band — เปิดประตู 19:00 น.",
  },
  {
    artist: {
      name: "Tilly Birds",
    },
    venue: {
      name: "Lido Connect Hall 2",
      district: "เขตปทุมวัน",
      province: "กรุงเทพมหานคร",
    },
    eventDate: new Date("2026-12-15T20:00:00+07:00"),
    timeText: "20:00 น.",
    notes: "Special Acoustic & Electric Showcase",
  },
  {
    artist: {
      name: "TaitosmitH",
    },
    venue: {
      name: "ร้าน ตะวันแดง สาดแสงเดือน ขอนแก่น",
      district: "อำเภอเมืองขอนแก่น",
      province: "ขอนแก่น",
    },
    eventDate: new Date("2026-12-18T22:00:00+07:00"),
    timeText: "22:00 น.",
    notes: "ทัวร์เพื่อชีวิตยุคใหม่ เต็มโชว์ 90 นาที",
  },
  {
    artist: {
      name: "Bowkylion",
    },
    venue: {
      name: "ร้าน Differ Pub Pattaya",
      district: "อำเภอบางละมุง",
      province: "ชลบุรี",
    },
    eventDate: new Date("2026-12-20T22:30:00+07:00"),
    timeText: "22:30 น.",
    notes: "Exclusive Night Live at Pattaya",
  },
  {
    artist: {
      name: "Polycat",
    },
    venue: {
      name: "ร้าน Timber Hut Phuket",
      district: "อำเภอเมืองภูเก็ต",
      province: "ภูเก็ต",
    },
    eventDate: new Date("2026-12-26T21:00:00+07:00"),
    timeText: "21:00 น.",
    notes: "Synth-Pop Year-End Party ภูเก็ต",
  },
];

async function main() {
  console.log("Seeding BEMEM SQLite database...");

  // Clear existing events so re-running seed stays idempotent and clean
  await prisma.event.deleteMany();

  for (const item of SEED_CONCERTS) {
    const artist = await prisma.artist.upsert({
      where: { name: item.artist.name },
      update: {},
      create: {
        name: item.artist.name,
      },
    });

    const normalizedName = normalizeVenueName(item.venue.name);

    const venue = await prisma.venue.upsert({
      where: {
        normalizedName_province: {
          normalizedName,
          province: item.venue.province,
        },
      },
      update: {
        name: item.venue.name,
        district: item.venue.district,
      },
      create: {
        name: item.venue.name,
        normalizedName,
        district: item.venue.district,
        province: item.venue.province,
      },
    });

    await prisma.event.create({
      data: {
        artistId: artist.id,
        venueId: venue.id,
        eventDate: item.eventDate,
        timeText: item.timeText,
        notes: item.notes,
      },
    });
  }

  const total = await prisma.event.count();
  console.log(`Seeded ${total} concert events across 5 provinces.`);
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
