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
  const musicCategory = categories.find(c => c.name === 'Music')!;
  const tvCategory = categories.find(c => c.name === 'TV Shows')!;

  await prisma.question.createMany({
    skipDuplicates: true,
    data: [
      // Movies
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
        content: 'A superhero team assembles to fight alien invasion in New York',
        answers: ['avengers', 'the avengers'],
        hint: 'Earth\'s Mightiest Heroes',
        difficulty: 1,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'A clownfish dad searches the ocean for his missing son',
        answers: ['finding nemo', 'nemo'],
        hint: 'Just keep swimming',
        difficulty: 1,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Toys come to life when humans aren\'t looking',
        answers: ['toy story'],
        hint: 'To infinity and beyond',
        difficulty: 1,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'A young girl enters a magical world and must defeat an evil witch',
        answers: ['wizard of oz', 'the wizard of oz'],
        hint: 'There\'s no place like home',
        difficulty: 2,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'A man relives the same day over and over again',
        answers: ['groundhog day'],
        hint: 'February 2nd',
        difficulty: 2,
        categoryId: movieCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Dinosaurs are brought back to life in a theme park',
        answers: ['jurassic park'],
        hint: 'Life finds a way',
        difficulty: 1,
        categoryId: movieCategory.id,
      },
      {
        type: 'IMAGE',
        content: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800',
        textOverlay: 'What movie features this iconic tower?',
        answers: ['the lord of the rings', 'lord of the rings', 'lotr', 'the two towers'],
        hint: 'Middle-earth adventure',
        difficulty: 2,
        categoryId: movieCategory.id,
      },

      // Video Games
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
      {
        type: 'TEXT',
        content: 'A blue hedgehog runs at supersonic speeds collecting rings',
        answers: ['sonic', 'sonic the hedgehog'],
        hint: 'Gotta go fast',
        difficulty: 1,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Battle royale game where 100 players fight to be the last one standing',
        answers: ['fortnite'],
        hint: 'Where we dropping boys?',
        difficulty: 1,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Players catch creatures and battle them in turn-based combat',
        answers: ['pokemon'],
        hint: 'Gotta catch em all',
        difficulty: 1,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: 'A hero wakes up after 100 years to save Hyrule',
        answers: ['breath of the wild', 'zelda breath of the wild', 'botw'],
        hint: 'Link\'s latest adventure',
        difficulty: 2,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: '5v5 tactical shooter where attackers plant a spike',
        answers: ['valorant'],
        hint: 'Riot Games shooter',
        difficulty: 2,
        categoryId: gameCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Survive and escape from zombies in Raccoon City',
        answers: ['resident evil'],
        hint: 'T-Virus outbreak',
        difficulty: 2,
        categoryId: gameCategory.id,
      },
      {
        type: 'IMAGE',
        content: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800',
        textOverlay: 'Which game franchise features blocks like these?',
        answers: ['minecraft'],
        hint: 'Mine and craft',
        difficulty: 1,
        categoryId: gameCategory.id,
      },

      // Music
      {
        type: 'TEXT',
        content: 'British band famous for "Bohemian Rhapsody"',
        answers: ['queen'],
        hint: 'Freddie Mercury\'s band',
        difficulty: 1,
        categoryId: musicCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Pop star known as the "King of Pop"',
        answers: ['michael jackson'],
        hint: 'Moonwalk inventor',
        difficulty: 1,
        categoryId: musicCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Canadian rapper known for "God\'s Plan" and "Hotline Bling"',
        answers: ['drake'],
        hint: 'Started from the bottom',
        difficulty: 1,
        categoryId: musicCategory.id,
      },
      {
        type: 'TEXT',
        content: 'British boy band with hits like "What Makes You Beautiful"',
        answers: ['one direction'],
        hint: 'Harry Styles was a member',
        difficulty: 1,
        categoryId: musicCategory.id,
      },
      {
        type: 'TEXT',
        content: 'South Korean boy band that became a global phenomenon',
        answers: ['bts'],
        hint: 'Bangtan Boys',
        difficulty: 1,
        categoryId: musicCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Singer known for "Rolling in the Deep" and "Hello"',
        answers: ['adele'],
        hint: 'British powerhouse vocalist',
        difficulty: 1,
        categoryId: musicCategory.id,
      },

      // TV Shows
      {
        type: 'TEXT',
        content: 'Six friends hang out at Central Perk coffee shop',
        answers: ['friends'],
        hint: 'Could I BE any more obvious?',
        difficulty: 1,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Fantasy series about the fight for the Iron Throne',
        answers: ['game of thrones'],
        hint: 'Winter is coming',
        difficulty: 1,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Yellow family living in Springfield',
        answers: ['the simpsons', 'simpsons'],
        hint: 'D\'oh!',
        difficulty: 1,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Chemistry teacher turns to cooking methamphetamine',
        answers: ['breaking bad'],
        hint: 'Say my name',
        difficulty: 2,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Kids in small town encounter supernatural events in the 1980s',
        answers: ['stranger things'],
        hint: 'The Upside Down',
        difficulty: 1,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Detectives solve crimes in Brooklyn\'s 99th precinct',
        answers: ['brooklyn nine nine', 'brooklyn 99', 'b99'],
        hint: 'Cool cool cool cool cool',
        difficulty: 2,
        categoryId: tvCategory.id,
      },
      {
        type: 'TEXT',
        content: 'Paper company employees deal with awkward boss',
        answers: ['the office', 'office'],
        hint: 'That\'s what she said',
        difficulty: 1,
        categoryId: tvCategory.id,
      },
    ],
  });

  console.log('Created 35+ sample questions');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
