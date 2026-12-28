export type SongPick = {
  id: string;
  userId: string;
  pickedOn: string;
  videoId: string;
  title: string;
  channel: string | null;
  note: string | null;
  createdAt: string;
};

export type SongPreview = {
  videoId: string;
  title: string;
  channel: string | null;
};

/** What both phones should be playing. Positions are seconds; `at` is the sender's clock in ms. */
export type ListenState = {
  videoId: string;
  title: string;
  playing: boolean;
  position: number;
  at: number;
  by: string;
};
