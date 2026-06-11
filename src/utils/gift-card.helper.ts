export function isGiftCardExpired(
  expiresAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (expiresAt == null) {
    return false;
  }
  return new Date(expiresAt).getTime() <= now.getTime();
}

export function assertGiftCardNotExpired(
  card: { id?: number; card_number?: string; expires_at?: Date | string | null },
  now: Date = new Date(),
): void {
  if (!isGiftCardExpired(card.expires_at, now)) {
    return;
  }
  const label =
    card.card_number?.trim() ||
    (card.id != null && card.id > 0 ? `Gift card ${card.id}` : 'Gift card');
  throw new Error(`${label} has expired`);
}
