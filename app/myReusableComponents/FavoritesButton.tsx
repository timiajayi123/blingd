'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ID, Permission, Role } from 'appwrite';
import clsx from 'clsx';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { databases, Config } from '@/lib/appwriteConfig';
import {
  currentFavoriteSnapshot,
  invalidateFavoriteSnapshot,
  loadFavoriteSnapshot,
  onFavoritesChanged,
  setFavoriteDocument,
} from '@/lib/favoritesSnapshot';

export default function FavoritesButton({ productId }: { productId: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [favoriteDocId, setFavoriteDocId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [animate, setAnimate] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const sync = () => {
      const snapshot = currentFavoriteSnapshot();
      if (!active || !snapshot) return;
      setUserId(snapshot.userId);
      setFavoriteDocId(snapshot.byProduct.get(productId) ?? null);
    };
    const unsubscribe = onFavoritesChanged(sync);
    sync();
    void loadFavoriteSnapshot().then(sync).catch(() => {
      if (active) toast.error('Could not load your favorites');
    });
    return () => { active = false; unsubscribe(); };
  }, [productId]);

  const toggleFavorite = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (pending) return;
    if (!userId) {
      toast.error('Please sign in to add favorites', {
        action: { label: 'Sign In', onClick: () => router.push('/signin') },
      });
      return;
    }

    setPending(true);
    setAnimate(true);
    window.setTimeout(() => setAnimate(false), 500);
    const previousId = favoriteDocId;
    try {
      if (previousId) {
        setFavoriteDocument(productId, null);
        await databases.deleteDocument(Config.databaseId, Config.favoritesCollectionId, previousId);
        toast.success('Removed from favorites');
      } else {
        const document = await databases.createDocument(
          Config.databaseId, Config.favoritesCollectionId, ID.unique(),
          { userId, productId },
          [Permission.read(Role.user(userId)), Permission.write(Role.user(userId))],
        );
        setFavoriteDocument(productId, document.$id);
        toast.success('Added to favorites');
      }
    } catch {
      setFavoriteDocument(productId, previousId);
      invalidateFavoriteSnapshot();
      void loadFavoriteSnapshot().catch(() => {});
      toast.error('Failed to update favorites');
    } finally {
      setPending(false);
    }
  };

  return (
    <button onClick={toggleFavorite} disabled={pending}
      aria-label={favoriteDocId ? 'Remove from favorites' : 'Add to favorites'}
      className="absolute top-2 right-2 z-20 p-2 rounded-full hover:bg-black/5 transition-all opacity-0 group-hover:opacity-100 duration-300"
      title={favoriteDocId ? 'Remove from favorites' : 'Add to favorites'}>
      <Heart className={clsx('w-5 h-5 transition-all duration-300 ease-in-out', {
        'text-black fill-black scale-110': favoriteDocId || animate,
        'text-gray-400 hover:text-black': !favoriteDocId && !animate,
      })} />
    </button>
  );
}
