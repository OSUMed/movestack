import { getVideoEmbedUrl } from './video-embed';

it.each(['964772330', '958133337', '962690212'])(
  'embeds imported Vimeo video %s',
  (id) => {
    expect(getVideoEmbedUrl(`https://vimeo.com/${id}`)).toBe(
      `https://player.vimeo.com/video/${id}`,
    );
  },
);
it.each([
  'https://vimeo.com/123456789/abc123',
  'https://player.vimeo.com/video/123456789?h=abc123',
])('preserves unlisted Vimeo access for %s', (url) => {
  expect(getVideoEmbedUrl(url)).toBe(
    'https://player.vimeo.com/video/123456789?h=abc123',
  );
});
it.each(['886', '14m46s'])('preserves YouTube start time %s', (time) => {
  expect(getVideoEmbedUrl(`https://youtu.be/S6rqpxVGKZ4?t=${time}`)).toBe(
    'https://www.youtube.com/embed/S6rqpxVGKZ4?playsinline=1&start=886',
  );
});
it.each([
  'javascript:alert(1)',
  'https://vimeo.com.evil.test/123456789',
  'https://example.com/123456789',
  'https://vimeo.com/not-a-video',
])('rejects unsafe or unsupported URL %s', (url) => {
  expect(getVideoEmbedUrl(url)).toBeNull();
});
