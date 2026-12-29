// What to tell the user when a save fails: the first field problem, or the server's message.
export const errorText = (err: unknown) => {
  const data = (err as any)?.response?.data;
  return data?.issues?.[0]?.message ?? data?.error?.message ?? data?.error ?? 'Could not save. Check your connection and try again.';
};
