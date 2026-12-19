import { describe, expect, it } from 'vitest'
import { storagePath } from './adminApi'

describe('storagePath', () => {
  it('finds the file path inside a public photo address', () => {
    expect(
      storagePath(
        'https://abc.supabase.co/storage/v1/object/public/boat-photos/victa-maris-50/1-foto.webp',
      ),
    ).toBe('victa-maris-50/1-foto.webp')
  })

  it('ignores addresses outside the photo bucket', () => {
    expect(storagePath('https://exemplo.com/foto.webp')).toBeNull()
  })
})
