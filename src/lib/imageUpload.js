import { uploadsApi } from '../api/endpoints'

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function imageFileProblem(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Formato não suportado. Use JPG, PNG ou WebP.'
  if (file.size === 0) return 'O ficheiro está vazio.'
  if (file.size > MAX_IMAGE_BYTES) return 'A imagem excede 5 MB.'
  return null
}

/** XMLHttpRequest because fetch does not report upload progress. */
function putFile(url, file, { onProgress, signal }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`O armazenamento recusou o envio (HTTP ${xhr.status}).`))
    xhr.onerror = () => reject(new Error('Não foi possível enviar a imagem para o armazenamento.'))
    xhr.onabort = () => reject(new DOMException('Envio cancelado.', 'AbortError'))
    xhr.onloadend = () => signal?.removeEventListener('abort', abort)
    signal?.addEventListener('abort', abort)
    xhr.send(file)
  })
}

/** Uploads straight to storage through a pre-signed URL and returns the public URL. */
export async function uploadImage(file, { onProgress, signal } = {}) {
  const problem = imageFileProblem(file)
  if (problem) throw new Error(problem)
  const presigned = await uploadsApi.create({ contentType: file.type, sizeBytes: file.size })
  signal?.throwIfAborted()
  await putFile(presigned.uploadUrl, file, { onProgress, signal })
  return presigned.fileUrl
}
