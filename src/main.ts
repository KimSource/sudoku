import './style.css'
import { setupPwa } from './pwa'

document.documentElement.dataset.build =
  import.meta.env.VITE_BUILD_LABEL ?? 'production'

void setupPwa()
