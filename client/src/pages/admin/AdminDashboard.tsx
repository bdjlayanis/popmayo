import { useEffect, useState } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { questionsApi, QuestionStats } from '../../lib/api';

export function AdminDashboard() {
  const { token } = useAuthStore();
  const [stats, setStats] = useState<QuestionStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    if (!token) return;

    try {
      const data = await questionsApi.getStats(token);
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setIsLoading(false);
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
      <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

      {/* Stats Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="card">
          <p className="text-gray-400 text-sm mb-1">Total Questions</p>
          <p className="text-3xl font-bold">{stats?.totalQuestions || 0}</p>
        </div>
        <div className="card">
          <p className="text-gray-400 text-sm mb-1">Categories</p>
          <p className="text-3xl font-bold">{stats?.totalCategories || 0}</p>
        </div>
        <div className="card">
          <p className="text-gray-400 text-sm mb-1">Image Questions</p>
          <p className="text-3xl font-bold">{stats?.byType?.IMAGE || 0}</p>
        </div>
        <div className="card">
          <p className="text-gray-400 text-sm mb-1">Text Questions</p>
          <p className="text-3xl font-bold">{stats?.byType?.TEXT || 0}</p>
        </div>
      </div>

      {/* Questions by Category */}
      {stats?.byCategory && stats.byCategory.length > 0 && (
        <div className="card">
          <h2 className="text-xl font-bold mb-4">Questions by Category</h2>
          <div className="space-y-3">
            {stats.byCategory.map((cat) => (
              <div key={cat.id} className="flex items-center gap-4">
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="flex-1">{cat.name}</span>
                <div className="flex items-center gap-3">
                  <div className="w-48 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, (cat.count / (stats.totalQuestions || 1)) * 100)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                  <span className="text-gray-400 w-12 text-right">{cat.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="mt-8">
        <h2 className="text-xl font-bold mb-4">Quick Actions</h2>
        <div className="flex gap-4">
          <a
            href="/admin/questions"
            className="btn btn-primary"
          >
            Add Questions
          </a>
          <a
            href="/admin/categories"
            className="btn btn-secondary"
          >
            Manage Categories
          </a>
        </div>
      </div>
    </div>
  );
}
