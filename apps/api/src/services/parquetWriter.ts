export interface ParquetSeriesRow {
  readonly seriesId: string
  readonly ts: string
  readonly vintageTs: string
  readonly value: number
  readonly source: string
  readonly releaseTs: string | null
}

class CompactWriter {
  private readonly chunks: number[] = []
  private lastFieldStack: number[] = [0]

  beginStruct(): void {
    this.lastFieldStack.push(0)
  }

  endStruct(): void {
    this.chunks.push(0)
    this.lastFieldStack.pop()
  }

  writeFieldHeader(fieldId: number, typeId: number): void {
    const lastId = this.lastFieldStack[this.lastFieldStack.length - 1] ?? 0
    const delta = fieldId - lastId
    if (delta > 0 && delta <= 15) {
      this.chunks.push((delta << 4) | typeId)
    } else {
      this.chunks.push(typeId)
      this.writeZigZag32(fieldId)
    }
    this.lastFieldStack[this.lastFieldStack.length - 1] = fieldId
  }

  writeVarint(n: number): void {
    let v = n >>> 0
    while (v >= 0x80) {
      this.chunks.push((v & 0x7f) | 0x80)
      v >>>= 7
    }
    this.chunks.push(v)
  }

  writeVarint64(n: bigint): void {
    let v = n
    while (v >= 0x80n) {
      this.chunks.push(Number((v & 0x7fn) | 0x80n))
      v >>= 7n
    }
    this.chunks.push(Number(v))
  }

  writeZigZag32(n: number): void {
    const zz = ((n << 1) ^ (n >> 31)) >>> 0
    this.writeVarint(zz)
  }

  writeZigZag64(n: bigint): void {
    const zz = (n << 1n) ^ (n >> 63n)
    this.writeVarint64(zz)
  }

  writeI32Field(fieldId: number, value: number): void {
    this.writeFieldHeader(fieldId, 5)
    this.writeZigZag32(value)
  }

  writeI64Field(fieldId: number, value: number): void {
    this.writeFieldHeader(fieldId, 6)
    this.writeZigZag64(BigInt(Math.trunc(value)))
  }

  writeStringRaw(value: string): void {
    const bytes = new TextEncoder().encode(value)
    this.writeVarint(bytes.length)
    for (let i = 0; i < bytes.length; i += 1) this.chunks.push(bytes[i]!)
  }

  writeStringField(fieldId: number, value: string): void {
    this.writeFieldHeader(fieldId, 8)
    this.writeStringRaw(value)
  }

  writeListHeader(fieldId: number, elemType: number, size: number): void {
    this.writeFieldHeader(fieldId, 9)
    if (size < 15) {
      this.chunks.push((size << 4) | elemType)
    } else {
      this.chunks.push(0xf0 | elemType)
      this.writeVarint(size)
    }
  }

  writeRawBytes(bytes: Uint8Array): void {
    for (let i = 0; i < bytes.length; i += 1) this.chunks.push(bytes[i]!)
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.chunks)
  }
}

function encodePlainStrings(values: readonly string[]): Uint8Array {
  const encoder = new TextEncoder()
  const encoded = values.map((s) => encoder.encode(s))
  let total = 0
  for (const b of encoded) total += 4 + b.length
  const buf = new Uint8Array(total)
  const view = new DataView(buf.buffer)
  let offset = 0
  for (const b of encoded) {
    view.setInt32(offset, b.length, true)
    offset += 4
    buf.set(b, offset)
    offset += b.length
  }
  return buf
}

function encodePlainDoubles(values: readonly number[]): Uint8Array {
  const buf = new Uint8Array(values.length * 8)
  const view = new DataView(buf.buffer)
  for (let i = 0; i < values.length; i += 1) {
    view.setFloat64(i * 8, values[i]!, true)
  }
  return buf
}

function encodeDataPageHeader(numValues: number, byteSize: number): Uint8Array {
  const w = new CompactWriter()
  w.beginStruct()
  w.writeI32Field(1, 0)
  w.writeI32Field(2, byteSize)
  w.writeI32Field(3, byteSize)
  w.writeFieldHeader(5, 12)
  w.beginStruct()
  w.writeI32Field(1, numValues)
  w.writeI32Field(2, 0)
  w.writeI32Field(3, 3)
  w.writeI32Field(4, 3)
  w.endStruct()
  w.endStruct()
  return w.toUint8Array()
}

interface ColumnSpec {
  readonly name: string
  readonly physicalType: 5 | 6
  readonly isUtf8: boolean
  readonly payload: Uint8Array
}

export function writeSeriesParquet(rows: readonly ParquetSeriesRow[]): Uint8Array {
  const magic = new TextEncoder().encode("PAR1")
  const colSpecs: ColumnSpec[] = [
    {
      name: "series_id",
      physicalType: 6,
      isUtf8: true,
      payload: encodePlainStrings(rows.map((r) => r.seriesId))
    },
    {
      name: "ts",
      physicalType: 6,
      isUtf8: true,
      payload: encodePlainStrings(rows.map((r) => r.ts))
    },
    {
      name: "vintage_ts",
      physicalType: 6,
      isUtf8: true,
      payload: encodePlainStrings(rows.map((r) => r.vintageTs))
    },
    {
      name: "value",
      physicalType: 5,
      isUtf8: false,
      payload: encodePlainDoubles(rows.map((r) => r.value))
    },
    {
      name: "source",
      physicalType: 6,
      isUtf8: true,
      payload: encodePlainStrings(rows.map((r) => r.source))
    },
    {
      name: "release_ts",
      physicalType: 6,
      isUtf8: true,
      payload: encodePlainStrings(rows.map((r) => r.releaseTs ?? ""))
    }
  ]

  const parts: Uint8Array[] = [magic]
  let currentOffset = 4

  const chunkMeta: {
    readonly spec: ColumnSpec
    readonly pageOffset: number
    readonly totalSize: number
  }[] = []

  if (rows.length > 0) {
    for (const spec of colSpecs) {
      const pageHeader = encodeDataPageHeader(rows.length, spec.payload.length)
      const pageOffset = currentOffset
      parts.push(pageHeader, spec.payload)
      const totalSize = pageHeader.length + spec.payload.length
      currentOffset += totalSize
      chunkMeta.push({ spec, pageOffset, totalSize })
    }
  }

  const metaWriter = new CompactWriter()
  metaWriter.beginStruct()
  metaWriter.writeI32Field(1, 1)

  metaWriter.writeListHeader(2, 12, 1 + colSpecs.length)
  metaWriter.beginStruct()
  metaWriter.writeStringField(4, "phark_series")
  metaWriter.writeI32Field(5, colSpecs.length)
  metaWriter.endStruct()

  for (const spec of colSpecs) {
    metaWriter.beginStruct()
    metaWriter.writeI32Field(1, spec.physicalType)
    metaWriter.writeI32Field(3, 0)
    metaWriter.writeStringField(4, spec.name)
    if (spec.isUtf8) {
      metaWriter.writeI32Field(6, 0)
    }
    metaWriter.endStruct()
  }

  metaWriter.writeI64Field(3, rows.length)

  if (rows.length > 0) {
    const totalGroupBytes = chunkMeta.reduce((acc, c) => acc + c.totalSize, 0)
    metaWriter.writeListHeader(4, 12, 1)
    metaWriter.beginStruct()
    metaWriter.writeListHeader(1, 12, chunkMeta.length)
    for (const cm of chunkMeta) {
      metaWriter.beginStruct()
      metaWriter.writeI64Field(2, cm.pageOffset)
      metaWriter.writeFieldHeader(3, 12)
      metaWriter.beginStruct()
      metaWriter.writeI32Field(1, cm.spec.physicalType)
      metaWriter.writeListHeader(2, 5, 1)
      metaWriter.writeZigZag32(0)
      metaWriter.writeListHeader(3, 8, 1)
      metaWriter.writeStringRaw(cm.spec.name)
      metaWriter.writeI32Field(4, 0)
      metaWriter.writeI64Field(5, rows.length)
      metaWriter.writeI64Field(6, cm.totalSize)
      metaWriter.writeI64Field(7, cm.totalSize)
      metaWriter.writeI64Field(9, cm.pageOffset)
      metaWriter.endStruct()
      metaWriter.endStruct()
    }
    metaWriter.writeI64Field(2, totalGroupBytes)
    metaWriter.writeI64Field(3, rows.length)
    metaWriter.endStruct()
  } else {
    metaWriter.writeListHeader(4, 12, 0)
  }

  metaWriter.writeStringField(6, "phark-quant-api")
  metaWriter.endStruct()

  const footerBytes = metaWriter.toUint8Array()
  const footerLenBuf = new Uint8Array(4)
  new DataView(footerLenBuf.buffer).setUint32(0, footerBytes.length, true)

  parts.push(footerBytes, footerLenBuf, magic)

  const totalBytes = parts.reduce((acc, p) => acc + p.length, 0)
  const out = new Uint8Array(totalBytes)
  let pos = 0
  for (const p of parts) {
    out.set(p, pos)
    pos += p.length
  }
  return out
}
