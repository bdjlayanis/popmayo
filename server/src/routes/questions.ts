import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateAdmin } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';

export const questionRouter = Router();

const questionSchema = z.object({
  type: z.enum(['IMAGE', 'TEXT']),
  content: z.string().min(1),
  textOverlay: z.string().optional().nullable(),
  answers: z.array(z.string().min(1)).min(1),
  hint: z.string().optional().nullable(),
  difficulty: z.number().int().min(1).max(5).optional(),
  categoryId: z.string().min(1),
  isActive: z.boolean().optional(),
});

// Get questions with pagination (admin only)
questionRouter.get('/', authenticateAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const categoryId = req.query.categoryId as string;
    const search = req.query.search as string;
    const type = req.query.type as string;

    const where: any = {};

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (type && (type === 'IMAGE' || type === 'TEXT')) {
      where.type = type;
    }

    if (search) {
      where.OR = [
        { content: { contains: search, mode: 'insensitive' } },
        { answers: { hasSome: [search] } },
      ];
    }

    const [questions, total] = await Promise.all([
      prisma.question.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, color: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.question.count({ where }),
    ]);

    res.json({
      questions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get questions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single question
questionRouter.get('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const question = await prisma.question.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    res.json({ question });
  } catch (error) {
    console.error('Get question error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create question
questionRouter.post('/', authenticateAdmin, async (req, res) => {
  try {
    const data = questionSchema.parse(req.body);

    // Verify category exists
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
    });

    if (!category) {
      return res.status(400).json({ error: 'Category not found' });
    }

    // Normalize answers (lowercase, trim)
    const normalizedAnswers = data.answers.map(a => a.toLowerCase().trim());

    const question = await prisma.question.create({
      data: {
        ...data,
        answers: normalizedAnswers,
      },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    res.status(201).json({ question });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    console.error('Create question error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload image for question
questionRouter.post('/upload', authenticateAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    res.json({ url: imageUrl });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Update question
questionRouter.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const data = questionSchema.partial().parse(req.body);

    // If category is being changed, verify it exists
    if (data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: data.categoryId },
      });

      if (!category) {
        return res.status(400).json({ error: 'Category not found' });
      }
    }

    // Normalize answers if provided
    if (data.answers) {
      data.answers = data.answers.map(a => a.toLowerCase().trim());
    }

    const question = await prisma.question.update({
      where: { id },
      data,
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    res.json({ question });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    console.error('Update question error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete question
questionRouter.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const question = await prisma.question.findUnique({
      where: { id },
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Delete associated image if it's a local upload
    if (question.type === 'IMAGE' && question.content.startsWith('/uploads/')) {
      const imagePath = path.join(process.cwd(), question.content);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    await prisma.question.delete({
      where: { id },
    });

    res.json({ message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Delete question error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Bulk delete questions
questionRouter.post('/bulk-delete', authenticateAdmin, async (req, res) => {
  try {
    const { ids } = z.object({ ids: z.array(z.string()) }).parse(req.body);

    // Get questions to delete their images
    const questions = await prisma.question.findMany({
      where: { id: { in: ids } },
    });

    // Delete associated images
    for (const question of questions) {
      if (question.type === 'IMAGE' && question.content.startsWith('/uploads/')) {
        const imagePath = path.join(process.cwd(), question.content);
        if (fs.existsSync(imagePath)) {
          fs.unlinkSync(imagePath);
        }
      }
    }

    const result = await prisma.question.deleteMany({
      where: { id: { in: ids } },
    });

    res.json({ deleted: result.count });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: error.errors });
    }
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Toggle question active status
questionRouter.patch('/:id/toggle', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const question = await prisma.question.findUnique({
      where: { id },
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    const updated = await prisma.question.update({
      where: { id },
      data: { isActive: !question.isActive },
      include: {
        category: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    res.json({ question: updated });
  } catch (error) {
    console.error('Toggle question error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get statistics
questionRouter.get('/stats/overview', authenticateAdmin, async (req, res) => {
  try {
    const [totalQuestions, totalCategories, byType, byCategory] = await Promise.all([
      prisma.question.count(),
      prisma.category.count(),
      prisma.question.groupBy({
        by: ['type'],
        _count: { type: true },
      }),
      prisma.category.findMany({
        include: {
          _count: {
            select: { questions: true },
          },
        },
      }),
    ]);

    res.json({
      totalQuestions,
      totalCategories,
      byType: byType.reduce((acc, item) => {
        acc[item.type] = item._count.type;
        return acc;
      }, {} as Record<string, number>),
      byCategory: byCategory.map(c => ({
        id: c.id,
        name: c.name,
        color: c.color,
        count: c._count.questions,
      })),
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});
