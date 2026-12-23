import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { uploadsApi } from '../api/endpoints'
import { MAX_IMAGE_BYTES, imageFileProblem, uploadImage } from './imageUpload'

const file = (over) => ({ type: 'image/png', size: 100, ...over })
let status
let sent

class FakeXhr {
  upload = {}
  headers = {}
  open(method, url) {
    Object.assign(this, { method, url })
  }
  setRequestHeader(k, v) {
    this.headers[k] = v
  }
  send(body) {
    sent = { method: this.method, url: this.url, headers: this.headers, body }
    this.upload.onprogress({ lengthComputable: true, loaded: 1, total: 2 })
    this.status = status
    this.onload()
    this.onloadend()
  }
}

beforeEach(() => {
  status = 200
  sent = null
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  vi.spyOn(uploadsApi, 'create').mockResolvedValue({ uploadUrl: 'https://s3/put', fileUrl: 'https://cdn/b.png' })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('imageFileProblem', () => {
  it('accepts supported images up to the limit', () => {
    expect(imageFileProblem(file({ size: MAX_IMAGE_BYTES }))).toBeNull()
  })
  it('rejects other types, empty and oversized files', () => {
    expect(imageFileProblem(file({ type: 'application/pdf' }))).toMatch('Formato')
    expect(imageFileProblem(file({ size: 0 }))).toMatch('vazio')
    expect(imageFileProblem(file({ size: MAX_IMAGE_BYTES + 1 }))).toMatch('5 MB')
  })
})

describe('uploadImage', () => {
  it('PUTs the file to the pre-signed URL and returns the public URL', async () => {
    const f = file()
    const onProgress = vi.fn()
    await expect(uploadImage(f, { onProgress })).resolves.toBe('https://cdn/b.png')
    expect(uploadsApi.create).toHaveBeenCalledWith({ contentType: 'image/png', sizeBytes: 100 })
    expect(sent).toEqual({ method: 'PUT', url: 'https://s3/put', headers: { 'Content-Type': 'image/png' }, body: f })
    expect(onProgress).toHaveBeenCalledWith(50)
  })

  it('reports a storage rejection', async () => {
    status = 403
    await expect(uploadImage(file())).rejects.toThrow('HTTP 403')
  })

  it('does not send anything when cancelled meanwhile', async () => {
    const c = new AbortController()
    c.abort()
    await expect(uploadImage(file(), { signal: c.signal })).rejects.toMatchObject({ name: 'AbortError' })
    expect(sent).toBeNull()
  })
})
