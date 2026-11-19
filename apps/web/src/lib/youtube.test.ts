import { getYoutubeId } from './youtube';

it.each([
  'https://www.youtube.com/watch?v=2C-uNgKwPLE',
  'https://youtu.be/2C-uNgKwPLE?si=share',
  'https://www.youtube.com/shorts/2C-uNgKwPLE',
  'https://www.youtube.com/embed/2C-uNgKwPLE',
  'https://www.youtube.com/live/2C-uNgKwPLE',
])('extracts a video ID from %s', (url) => {
  expect(getYoutubeId(url)).toBe('2C-uNgKwPLE');
});

it.each([
  'invalid',
  'https://youtube.com.evil.test/watch?v=2C-uNgKwPLE',
  'https://www.instagram.com/reel/2C-uNgKwPLE',
  'https://youtube.com/watch?v=bad',
])('does not embed %s', (url) => {
  expect(getYoutubeId(url)).toBeNull();
});
