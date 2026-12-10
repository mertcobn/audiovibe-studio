import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { X32_JACKS, x32Model } from './model'

deviceModelContract(x32Model, X32_JACKS.map((j) => j.id))
