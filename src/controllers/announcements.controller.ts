import createHttpError from "http-errors";
import type { Request, Response } from "express";
import type { Prisma } from "../../generated/prisma/client.ts";
import prisma from "../../prisma/client.ts";
import type {
  AnnouncementParams,
  CreateAnnouncementBody,
  GetAnnouncementsQuery,
  UpdateAnnouncementBody,
} from "../validators/announcements.validator.ts";

const announcementInclude = {
  user: {
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
    },
  },
} satisfies Prisma.AnnouncementInclude;

const getAuthenticatedUserId = (
  req: { user?: import("jsonwebtoken").JwtPayload },
): number => {
  const userId = Number(req.user?.sub);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw createHttpError(401, "Authentication required");
  }
  return userId;
};

export const getAllAnnouncements = async (
  _req: Request,
  res: Response<any, { query: GetAnnouncementsQuery }>,
) => {
  const { search, sort = "newest", page = 1 } = res.locals.query;
  const perPage = 10;
  const skip = (page - 1) * perPage;

  const where: Prisma.AnnouncementWhereInput = {};
  if (search) {
    where.title = {
      contains: search,
      mode: "insensitive",
    };
  }

  const [data, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      skip,
      take: perPage,
      orderBy: {
        createdAt: sort === "oldest" ? "asc" : "desc",
      },
      include: announcementInclude,
    }),
    prisma.announcement.count({ where }),
  ]);

  res.status(200).json({
    data,
    pagination: {
      total,
      page,
      totalPages: Math.ceil(total / perPage),
      perPage,
    },
  });
};

export const getAnnouncementById = async (
  req: Request<AnnouncementParams>,
  res: Response,
) => {
  const announcement = await prisma.announcement.findUnique({
    where: { id: req.params.id },
    include: announcementInclude,
  });

  if (!announcement) {
    throw createHttpError(404, "Announcement not found");
  }

  res.status(200).json(announcement);
};

export const createAnnouncement = async (
  req: Request<{}, {}, CreateAnnouncementBody>,
  res: Response,
) => {
  const userId = getAuthenticatedUserId(req);
  const announcement = await prisma.announcement.create({
    data: {
      ...req.body,
      userId,
    },
    include: announcementInclude,
  });

  res.status(201).json(announcement);
};

export const updateAnnouncement = async (
  req: Request<AnnouncementParams, {}, UpdateAnnouncementBody>,
  res: Response,
) => {
  const userId = getAuthenticatedUserId(req);
  const announcement = await prisma.announcement.findUnique({
    where: { id: req.params.id },
    select: { userId: true },
  });

  if (!announcement) {
    throw createHttpError(404, "Announcement not found");
  }

  if (announcement.userId !== userId) {
    throw createHttpError(403, "Access denied");
  }

  const updated = await prisma.announcement.update({
    where: { id: req.params.id },
    data: req.body,
    include: announcementInclude,
  });

  res.status(200).json(updated);
};

export const deleteAnnouncement = async (
  req: Request<AnnouncementParams>,
  res: Response,
) => {
  const userId = getAuthenticatedUserId(req);
  const announcement = await prisma.announcement.findUnique({
    where: { id: req.params.id },
    select: { userId: true },
  });

  if (!announcement) {
    throw createHttpError(404, "Announcement not found");
  }

  if (announcement.userId !== userId) {
    throw createHttpError(403, "Access denied");
  }

  await prisma.announcement.delete({
    where: { id: req.params.id },
  });

  res.status(204).end();
};
