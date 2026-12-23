import { prepareImage } from '../../src/media/prepareImage'

// The page exposes `prepareImage`; the control is added with the control itself.
declare global {
  interface Window {
    prepareImage: typeof prepareImage
  }
}

window.prepareImage = prepareImage
