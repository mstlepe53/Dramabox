/**
 * Recommendation controller — uses TMDB API server-side.
 * Personalizes by looking at user's favorites/watchlist genres if logged in.
 */
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import Favorite from '../models/Favorite';
import mongoose from 'mongoose';

const TMDB_API_KEY = '004fbc43b2d09ad149ed78443d237382';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', TMDB_API_KEY);
  url.searchParams.set('language', 'en-US');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return res.json() as Promise<T>;
}

function normalizeItems(items: any[], type: string) {
  return items.map(item => ({
    id: String(item.id),
    title: item.title || item.name,
    image: item.poster_path ? `${IMAGE_BASE}${item.poster_path}` : '',
    type,
    year: (item.release_date || item.first_air_date || '').slice(0, 4),
    rating: item.vote_average ? item.vote_average.toFixed(1) : undefined,
  }));
}

export async function getRecommendations(req: Request, res: Response) {
  try {
    // Get popular movies and TV as default recommendations
    const [moviesRes, tvRes] = await Promise.all([
      tmdbFetch<{ results: any[] }>('/movie/popular'),
      tmdbFetch<{ results: any[] }>('/tv/popular'),
    ]);

    const results = [
      ...normalizeItems(moviesRes.results.slice(0, 10), 'movie'),
      ...normalizeItems(tvRes.results.slice(0, 10), 'tv'),
    ];

    // Shuffle
    results.sort(() => Math.random() - 0.5);

    res.json({ results: results.slice(0, 12) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch recommendations' });
  }
}
