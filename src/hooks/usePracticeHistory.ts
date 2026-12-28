import { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import type { PracticeEntry } from '../utils/practice';

// Lets the charts reload after ratings are saved elsewhere on the page.
const CHANGED_EVENT = 'practice-history-changed';

export const notifyPracticeChanged = () => window.dispatchEvent(new Event(CHANGED_EVENT));

export function usePracticeHistory(studentId: string | undefined) {
  const [entries, setEntries] = useState<PracticeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!studentId) return;
    try {
      const response = await apiClient.get<{ entries: PracticeEntry[] }>(`/practice/students/${studentId}`);
      setEntries(response.data?.entries ?? []);
      setError('');
    } catch {
      setError('Failed to load practice history.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
    const reload = () => void load();
    window.addEventListener(CHANGED_EVENT, reload);
    return () => window.removeEventListener(CHANGED_EVENT, reload);
  }, [load]);

  return { entries, loading, error };
}
