import { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { useStore } from '../context/StoreContext';
import { MENU } from '../utils/endpoints';

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  dietary?: string;
  rating?: number;
  isAvailable: boolean;
  outletId?: string;
};

export const useMenu = (outletId?: string, category?: string) => {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { authToken } = useStore();

  const fetchItems = async () => {
    setLoading(true);
    setError(null);

    try {
      let params = 'limit=100';
      if (outletId) params += `&outletId=${outletId}`;
      if (category && category !== 'All') params += `&category=${category}`;

      const data = await apiFetch(MENU.ITEMS(params), {}, authToken || '');
      setItems(data || []);
    } catch (err: any) {
      console.error('Failed to fetch menu items:', err);
      setError(err.message || 'Failed to load menu');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [outletId, category]);

  return { items, loading, error, refetch: fetchItems };
};

export const useSearchMenu = (
  searchQuery: string,
  filters?: {
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    dietary?: string;
  }
) => {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const { authToken } = useStore();

  const search = async () => {
    if (!searchQuery && !filters) {
      setItems([]);
      return;
    }

    setLoading(true);

    try {
      let params = '';
      if (searchQuery) params += `search=${encodeURIComponent(searchQuery)}&`;
      if (filters?.category && filters.category !== 'All') params += `category=${filters.category}&`;
      if (filters?.minPrice) params += `minPrice=${filters.minPrice}&`;
      if (filters?.maxPrice) params += `maxPrice=${filters.maxPrice}&`;
      if (filters?.dietary) params += `dietary=${filters.dietary}&`;

      const data = await apiFetch(MENU.ITEMS(params), {}, authToken || '');
      setItems(data || []);
    } catch (err) {
      console.error('Search failed:', err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      search();
    }, 300); // Debounce

    return () => clearTimeout(timer);
  }, [searchQuery, filters?.category, filters?.minPrice, filters?.maxPrice, filters?.dietary]);

  return { items, loading };
};
