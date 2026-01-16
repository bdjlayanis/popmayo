import { useEffect, useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { categoriesApi, Category } from '../../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export function AdminCategories() {
  const { token } = useAuthStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#6366f1');

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    if (!token) return;

    try {
      const data = await categoriesApi.getAll(token, true);
      setCategories(data.categories);
    } catch (error) {
      toast.error('Failed to load categories');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setColor('#6366f1');
    setEditingId(null);
    setIsCreating(false);
  };

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description || '');
    setColor(category.color);
    setIsCreating(false);
  };

  const handleCreate = async () => {
    if (!token || !name.trim()) {
      toast.error('Name is required');
      return;
    }

    try {
      const data = await categoriesApi.create(token, {
        name: name.trim(),
        description: description.trim() || undefined,
        color,
      });
      setCategories([...categories, data.category]);
      toast.success('Category created');
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create category');
    }
  };

  const handleUpdate = async () => {
    if (!token || !editingId || !name.trim()) {
      toast.error('Name is required');
      return;
    }

    try {
      const data = await categoriesApi.update(token, editingId, {
        name: name.trim(),
        description: description.trim() || undefined,
        color,
      });
      setCategories(categories.map(c => c.id === editingId ? data.category : c));
      toast.success('Category updated');
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update category');
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;

    if (!confirm('Are you sure you want to delete this category?')) return;

    try {
      await categoriesApi.delete(token, id);
      setCategories(categories.filter(c => c.id !== id));
      toast.success('Category deleted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete category');
    }
  };

  const handleToggle = async (id: string) => {
    if (!token) return;

    try {
      const data = await categoriesApi.toggle(token, id);
      setCategories(categories.map(c => c.id === id ? data.category : c));
    } catch (error) {
      toast.error('Failed to toggle category');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Categories</h1>
        <button
          onClick={() => {
            resetForm();
            setIsCreating(true);
          }}
          className="btn btn-primary"
        >
          + New Category
        </button>
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingId) && (
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">
            {isCreating ? 'Create Category' : 'Edit Category'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 rounded-lg"
                placeholder="Category name"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-12 h-10 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="flex-1 px-4 py-2 rounded-lg font-mono"
                  placeholder="#000000"
                />
              </div>
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-sm text-gray-400 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 rounded-lg resize-none"
              rows={2}
              placeholder="Optional description"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={isCreating ? handleCreate : handleUpdate}
              className="btn btn-primary"
            >
              {isCreating ? 'Create' : 'Save Changes'}
            </button>
            <button onClick={resetForm} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Categories List */}
      <div className="space-y-3">
        {categories.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-gray-400">No categories yet. Create one to get started!</p>
          </div>
        ) : (
          categories.map((category) => (
            <div
              key={category.id}
              className={clsx(
                'card flex items-center gap-4',
                !category.isActive && 'opacity-60'
              )}
            >
              <div
                className="w-4 h-4 rounded-full flex-shrink-0"
                style={{ backgroundColor: category.color }}
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold">{category.name}</h3>
                {category.description && (
                  <p className="text-sm text-gray-400 truncate">{category.description}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  {category._count?.questions || 0} questions
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleToggle(category.id)}
                  className={clsx(
                    'px-3 py-1 rounded text-sm',
                    category.isActive
                      ? 'bg-green-900/30 text-green-400'
                      : 'bg-gray-800 text-gray-400'
                  )}
                >
                  {category.isActive ? 'Active' : 'Inactive'}
                </button>
                <button
                  onClick={() => handleEdit(category)}
                  className="btn btn-secondary text-sm"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(category.id)}
                  className="btn btn-danger text-sm"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
