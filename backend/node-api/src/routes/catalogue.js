// GET /api/catalogue - machines + services from MySQL (60 s in-memory cache).
import { Router } from 'express';
import { getCatalogue } from '../services/catalogue-service.js';
import { config } from '../config/index.js';
import { asyncHandler } from '../utils/async-handler.js';

export const catalogueRouter = Router();

catalogueRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { data, hit } = await getCatalogue();
    res.set('X-Cache', hit ? 'HIT' : 'MISS');
    // Same freshness as the in-memory cache; CDNs/browsers may serve a stale copy for 5 more minutes
    // while revalidating (and if node-api is briefly down). Express adds a weak ETag -> 304 on revalidation.
    const maxAge = Math.round(config.catalogueCacheMs / 1000);
    res.set('Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=300`);
    res.json(data);
  }),
);
