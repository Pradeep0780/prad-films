export interface VideoItem {
  id: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  videoUrl: string;
  language?: string;
  category?: string;
  createdBy: string;
  createdAt: number;
}
