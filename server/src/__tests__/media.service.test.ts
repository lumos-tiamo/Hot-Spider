import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { MediaService } from '../media/media.service';

vi.mock('axios');
const mockedGet = vi.mocked(axios.get);

describe('MediaService.streamMedia', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects a URL whose host is not on the allowlist', async () => {
    const service = new MediaService();
    await expect(service.streamMedia('https://evil.example.com/x.mp4', undefined)).rejects.toThrow(
      /unsupported media host/,
    );
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('rejects a look-alike domain that merely contains an allowed suffix as a substring', async () => {
    const service = new MediaService();
    await expect(service.streamMedia('https://douyinpic.com.evil.com/x.jpg', undefined)).rejects.toThrow(
      /unsupported media host/,
    );
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('rejects an unparseable URL', async () => {
    const service = new MediaService();
    await expect(service.streamMedia('not-a-url', undefined)).rejects.toThrow(/invalid url/i);
  });

  it.each(['pbs.twimg.com', 'video.twimg.com', 'douyinpic.com', 'p3-sign.douyinpic.com', 'p26-sign.douyinpic.com'])('allows %s', async (host) => {
    mockedGet.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
      data: Buffer.from('img-bytes'),
    });
    const service = new MediaService();
    const result = await service.streamMedia(`https://${host}/media/x.jpg`, undefined);
    expect(result.status).toBe(200);
    expect(result.contentType).toBe('image/jpeg');
  });

  it('forwards an incoming Range header upstream and passes through range-related response headers', async () => {
    mockedGet.mockResolvedValue({
      status: 206,
      headers: {
        'content-type': 'video/mp4',
        'content-range': 'bytes 0-99/1000',
        'accept-ranges': 'bytes',
        'content-length': '100',
      },
      data: Buffer.from('partial-bytes'),
    });

    const service = new MediaService();
    const result = await service.streamMedia('https://video.twimg.com/x.mp4', 'bytes=0-99');

    expect(mockedGet).toHaveBeenCalledWith(
      'https://video.twimg.com/x.mp4',
      expect.objectContaining({ headers: { Range: 'bytes=0-99' } }),
    );
    expect(result.status).toBe(206);
    expect(result.headers).toEqual({
      'content-range': 'bytes 0-99/1000',
      'accept-ranges': 'bytes',
      'content-length': '100',
    });
  });

  it('does not send a Range header upstream when none was provided', async () => {
    mockedGet.mockResolvedValue({ status: 200, headers: { 'content-type': 'video/mp4' }, data: Buffer.from('x') });
    const service = new MediaService();
    await service.streamMedia('https://video.twimg.com/x.mp4', undefined);
    expect(mockedGet).toHaveBeenCalledWith('https://video.twimg.com/x.mp4', expect.objectContaining({ headers: {} }));
  });

  it('surfaces a clear error when the connection to the upstream host itself fails (e.g. ETIMEDOUT)', async () => {
    mockedGet.mockRejectedValue(Object.assign(new Error('connect ETIMEDOUT 1.2.3.4:443'), { code: 'ETIMEDOUT' }));
    const service = new MediaService();
    await expect(service.streamMedia('https://video.twimg.com/x.mp4', undefined)).rejects.toThrow(
      /failed to reach media host/,
    );
  });

  it('surfaces a clear error when the upstream host returns neither 200 nor 206', async () => {
    mockedGet.mockResolvedValue({ status: 404, headers: {}, data: Buffer.from('') });
    const service = new MediaService();
    await expect(service.streamMedia('https://pbs.twimg.com/gone.jpg', undefined)).rejects.toThrow(/404/);
  });

  it('defaults content-type to application/octet-stream when upstream omits it', async () => {
    mockedGet.mockResolvedValue({ status: 200, headers: {}, data: Buffer.from('x') });
    const service = new MediaService();
    const result = await service.streamMedia('https://pbs.twimg.com/x', undefined);
    expect(result.contentType).toBe('application/octet-stream');
  });
});
