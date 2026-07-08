import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { questionsApi, categoriesApi, Question, Category, Pagination } from '../../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export function AdminQuestions() {
  const { token } = useAuthStore();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [filterCategory, setFilterCategory] = useState('');
  const [filterType, setFilterType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Form state
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formType, setFormType] = useState<'IMAGE' | 'TEXT'>('TEXT');
  const [formContent, setFormContent] = useState('');
  const [formTextOverlay, setFormTextOverlay] = useState('');
  const [formAnswers, setFormAnswers] = useState('');
  const [formDifficulty, setFormDifficulty] = useState(1);
  const [formCategoryId, setFormCategoryId] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [currentPage, filterCategory, filterType, searchQuery]);

  const loadCategories = async () => {
    if (!token) return;

    try {
      const data = await categoriesApi.getAll(token, true);
      setCategories(data.categories);
      if (data.categories.length > 0 && !formCategoryId) {
        setFormCategoryId(data.categories[0].id);
      }
    } catch (error) {
      toast.error('Failed to load categories');
    }
  };

  const loadQuestions = async () => {
    if (!token) return;

    setIsLoading(true);
    try {
      const data = await questionsApi.getAll(token, {
        page: currentPage,
        limit: 20,
        categoryId: filterCategory || undefined,
        type: filterType || undefined,
        search: searchQuery || undefined,
      });
      setQuestions(data.questions);
      setPagination(data.pagination);
    } catch (error) {
      toast.error('Failed to load questions');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormType('TEXT');
    setFormContent('');
    setFormTextOverlay('');
    setFormAnswers('');
    setFormDifficulty(1);
    if (categories.length > 0) {
      setFormCategoryId(categories[0].id);
    }
  };

  const handleEdit = (question: Question) => {
    setIsEditing(true);
    setEditingId(question.id);
    setFormType(question.type);
    setFormContent(question.content);
    setFormTextOverlay(question.textOverlay || '');
    setFormAnswers(question.answers.join(', '));
    setFormDifficulty(question.difficulty);
    setFormCategoryId(question.categoryId);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    setIsUploading(true);
    try {
      const data = await questionsApi.uploadImage(token, file);
      setFormContent(data.url);
      toast.success('Image uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!token) return;

    if (!formContent.trim()) {
      toast.error('Content is required');
      return;
    }

    if (!formAnswers.trim()) {
      toast.error('At least one answer is required');
      return;
    }

    if (!formCategoryId) {
      toast.error('Please select a category');
      return;
    }

    const answers = formAnswers
      .split(',')
      .map(a => a.trim())
      .filter(a => a.length > 0);

    const questionData = {
      type: formType,
      content: formContent.trim(),
      textOverlay: formType === 'IMAGE' && formTextOverlay.trim() ? formTextOverlay.trim() : null,
      answers,
      difficulty: formDifficulty,
      categoryId: formCategoryId,
    };

    try {
      if (editingId) {
        const data = await questionsApi.update(token, editingId, questionData);
        setQuestions(questions.map(q => q.id === editingId ? data.question : q));
        toast.success('Question updated');
      } else {
        const data = await questionsApi.create(token, questionData);
        setQuestions([data.question, ...questions]);
        toast.success('Question created');
      }
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save question');
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;

    if (!confirm('Are you sure you want to delete this question?')) return;

    try {
      await questionsApi.delete(token, id);
      setQuestions(questions.filter(q => q.id !== id));
      toast.success('Question deleted');
    } catch (error) {
      toast.error('Failed to delete question');
    }
  };

  const handleToggle = async (id: string) => {
    if (!token) return;

    try {
      const data = await questionsApi.toggle(token, id);
      setQuestions(questions.map(q => q.id === id ? data.question : q));
    } catch (error) {
      toast.error('Failed to toggle question');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Questions</h1>
        <button
          onClick={() => {
            resetForm();
            setIsEditing(true);
          }}
          className="btn btn-primary"
        >
          + New Question
        </button>
      </div>

      {/* Create/Edit Form */}
      {isEditing && (
        <div className="card mb-6">
          <h2 className="text-xl font-bold mb-4">
            {editingId ? 'Edit Question' : 'Create Question'}
          </h2>

          {/* Type Selection */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setFormType('TEXT')}
              className={clsx(
                'px-4 py-2 rounded-lg',
                formType === 'TEXT' ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-300'
              )}
            >
              Text Question
            </button>
            <button
              onClick={() => setFormType('IMAGE')}
              className={clsx(
                'px-4 py-2 rounded-lg',
                formType === 'IMAGE' ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-300'
              )}
            >
              Image Question
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* Content */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                {formType === 'IMAGE' ? 'Image URL *' : 'Question Text *'}
              </label>
              {formType === 'IMAGE' ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg"
                    placeholder="https://example.com/image.jpg"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 text-sm">or</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="btn btn-secondary text-sm"
                    >
                      {isUploading ? 'Uploading...' : 'Upload Image'}
                    </button>
                  </div>
                  {formContent && formContent.startsWith('/uploads') && (
                    <img
                      src={formContent}
                      alt="Preview"
                      className="max-h-32 rounded-lg"
                    />
                  )}
                </div>
              ) : (
                <textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg resize-none"
                  rows={3}
                  placeholder="Enter the question or clue"
                />
              )}
            </div>

            {/* Answers */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Accepted Answers * (comma separated)
              </label>
              <textarea
                value={formAnswers}
                onChange={(e) => setFormAnswers(e.target.value)}
                className="w-full px-4 py-2 rounded-lg resize-none"
                rows={3}
                placeholder="answer1, answer2, answer3"
              />
              <p className="text-xs text-gray-500 mt-1">
                Add multiple variations of the correct answer
              </p>
            </div>
          </div>

          {/* Text Overlay for Image Questions */}
          {formType === 'IMAGE' && (
            <div className="mb-4">
              <label className="block text-sm text-gray-400 mb-1">
                Text Overlay (optional)
              </label>
              <input
                type="text"
                value={formTextOverlay}
                onChange={(e) => setFormTextOverlay(e.target.value)}
                className="w-full px-4 py-2 rounded-lg"
                placeholder="Text to display over the image (e.g., 'What movie is this from?')"
              />
              <p className="text-xs text-gray-500 mt-1">
                This text will appear centered over the image during gameplay
              </p>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* Category */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">Category *</label>
              <select
                value={formCategoryId}
                onChange={(e) => setFormCategoryId(e.target.value)}
                className="w-full px-4 py-2 rounded-lg"
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Difficulty */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">
                Difficulty: {formDifficulty}
              </label>
              <input
                type="range"
                min="1"
                max="5"
                value={formDifficulty}
                onChange={(e) => setFormDifficulty(parseInt(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={handleSubmit} className="btn btn-primary">
              {editingId ? 'Save Changes' : 'Create Question'}
            </button>
            <button onClick={resetForm} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card mb-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search questions..."
            className="px-4 py-2 rounded-lg"
          />
          <select
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 rounded-lg"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 rounded-lg"
          >
            <option value="">All Types</option>
            <option value="TEXT">Text</option>
            <option value="IMAGE">Image</option>
          </select>
        </div>
      </div>

      {/* Questions List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
        </div>
      ) : questions.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400">No questions found. Create one to get started!</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {questions.map((question) => (
              <div
                key={question.id}
                className={clsx('card', !question.isActive && 'opacity-60')}
              >
                <div className="flex items-start gap-4">
                  {/* Type indicator */}
                  <div
                    className={clsx(
                      'w-10 h-10 rounded-lg flex items-center justify-center text-xl flex-shrink-0',
                      question.type === 'IMAGE' ? 'bg-purple-900/50' : 'bg-blue-900/50'
                    )}
                  >
                    {question.type === 'IMAGE' ? '🖼️' : '📝'}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded text-xs font-medium"
                        style={{
                          backgroundColor: question.category.color + '30',
                          color: question.category.color,
                        }}
                      >
                        {question.category.name}
                      </span>
                      <span className="text-xs text-gray-500">
                        Difficulty: {question.difficulty}/5
                      </span>
                    </div>

                    {question.type === 'IMAGE' ? (
                      <div className="flex items-center gap-3">
                        <img
                          src={question.content}
                          alt="Question"
                          className="w-16 h-16 object-cover rounded"
                        />
                        <span className="text-sm text-gray-400 truncate">
                          {question.content}
                        </span>
                      </div>
                    ) : (
                      <p className="text-gray-300 line-clamp-2">{question.content}</p>
                    )}

                    <div className="mt-2">
                      <span className="text-sm text-gray-400">Answers: </span>
                      <span className="text-sm text-green-400">
                        {question.answers.join(', ')}
                      </span>
                    </div>

                    {question.textOverlay && (
                      <p className="text-sm text-purple-400/70 mt-1">
                        Text Overlay: {question.textOverlay}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleToggle(question.id)}
                      className={clsx(
                        'px-3 py-1 rounded text-sm',
                        question.isActive
                          ? 'bg-green-900/30 text-green-400'
                          : 'bg-gray-800 text-gray-400'
                      )}
                    >
                      {question.isActive ? 'Active' : 'Inactive'}
                    </button>
                    <button
                      onClick={() => handleEdit(question)}
                      className="btn btn-secondary text-sm"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(question.id)}
                      className="btn btn-danger text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="btn btn-secondary"
              >
                Previous
              </button>
              <span className="px-4 text-gray-400">
                Page {currentPage} of {pagination.totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={currentPage === pagination.totalPages}
                className="btn btn-secondary"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
