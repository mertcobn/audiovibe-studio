import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { rio3224d2Model } from './model'

const ids = [...Array.from({ length: 32 }, (_, i) => `IN${i + 1}`), ...Array.from({ length: 24 }, (_, i) => `OUT${i + 1}`)]

deviceModelContract(rio3224d2Model, ids)
