export type WishType = "ORNAMENT" | "GIFT";
export type WishPattern = "SOLID" | "STRIPED" | "POLKA" | "STAR";

export interface Wish {
  id: string;
  senderName: string;
  hidden: boolean;
  /** Null while the wish is still gift-wrapped (sealed). */
  message: string | null;
  sealed: boolean;
  type: WishType;
  primaryColor: string;
  secondaryColor: string;
  pattern: WishPattern;
  stickerData: string | null;
  posX: number;
  posY: number;
  posZ: number;
  rotationY: number;
  createdAt: string;
}

export interface TreePayload {
  unlocked: boolean;
  isOwner: boolean;
  unlockAt: string | null;
  now: string;
  decorations: Wish[];
}
