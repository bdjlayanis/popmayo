import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Create default admin user
  const hashedPassword = await bcrypt.hash('admin123', 10);

  const admin = await prisma.admin.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: hashedPassword,
    },
  });

  console.log('Created admin user:', admin.username);

  // Create sample categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { name: 'Movies' },
      update: {},
      create: {
        name: 'Movies',
        description: 'Guess the movie from the image or clue',
        color: '#ef4444',
      },
    }),
    prisma.category.upsert({
      where: { name: 'Video Games' },
      update: {},
      create: {
        name: 'Video Games',
        description: 'Guess the video game',
        color: '#22c55e',
      },
    }),
    prisma.category.upsert({
      where: { name: 'Music' },
      update: {},
      create: {
        name: 'Music',
        description: 'Guess the artist or song',
        color: '#a855f7',
      },
    }),
    prisma.category.upsert({
      where: { name: 'TV Shows' },
      update: {},
      create: {
        name: 'TV Shows',
        description: 'Guess the TV show',
        color: '#3b82f6',
      },
    }),
    prisma.category.upsert({
      where: { name: 'Logos' },
      update: {},
      create: {
        name: 'Logos',
        description: 'Guess the brand or company',
        color: '#f59e0b',
      },
    }),
  ]);

  console.log('Created categories:', categories.map(c => c.name).join(', '));

  // Create sample questions
  const movieCategory = categories.find(c => c.name === 'Movies')!;
  const gameCategory = categories.find(c => c.name === 'Video Games')!;

  await prisma.question.createMany({
    skipDuplicates: true,
    data: [
      {
        type: 'TEXT',
        content: 'A young wizard discovers he has magical powers on his 11th birthday',
        answers: ['harry potter', 'harry potter and the philosophers stone', 'harry potter and the sorcerers stone'],
        hint: 'The boy who lived',
        difficulty: 1,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'A group of heroes must return a powerful ring to the fires of Mount Doom',
        answers: ['lord of the rings', 'lotr', 'the lord of the rings', 'fellowship of the ring'],
        hint: 'One ring to rule them all',
        difficulty: 2,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'An Italian plumber must save a princess from a turtle-like villain',
        answers: ['super mario', 'mario', 'super mario bros', 'mario bros'],
        hint: 'It\'s-a me!',
        difficulty: 1,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Players mine blocks and craft items in a procedurally generated 3D world',
        answers: ['minecraft'],
        hint: 'Creeper? Aw man...',
        difficulty: 1,
        categoryId: gameCategory.id,
      },
    ],
  });

  console.log('Created sample questions');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
