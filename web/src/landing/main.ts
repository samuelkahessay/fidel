import '../styles/landing.css'
import { starterKitLabel } from '../starterKit'
import { registerFonts } from '../fonts'

registerFonts()

const kit = document.querySelector('#starter-kit')
if (kit) kit.textContent = starterKitLabel
