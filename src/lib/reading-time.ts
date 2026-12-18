export function readingMinutes(input: string): number {
  const withoutCode = input.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  const chinese = (withoutCode.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (withoutCode.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil((chinese + words) / 350));
}
