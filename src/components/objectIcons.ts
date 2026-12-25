import { ObjectType } from '../services/interfaces/object'
import WardrobeIcon from '../assets/wardrobe.svg'
import CafeIcon from '../assets/cafe.svg'
import CanteenIcon from '../assets/canteen.svg'
import GymIcon from '../assets/gym.svg'
import ManToiletIcon from '../assets/man-toilet.svg'
import WomanToiletIcon from '../assets/women-toilet.svg'
import StairIcon from '../assets/stair.svg'
import DepartmentIcon from '../assets/department.svg'
import ChillZoneIcon from '../assets/chill-zone.svg'
import CabinetIcon from '../assets/Point Icon.svg'

export const OBJECT_ICONS: Record<ObjectType, string> = {
  cabinet: CabinetIcon,
  department: DepartmentIcon,
  'man-toilet': ManToiletIcon,
  'woman-toilet': WomanToiletIcon,
  stair: StairIcon,
  wardrobe: WardrobeIcon,
  gym: GymIcon,
  cafe: CafeIcon,
  canteen: CanteenIcon,
  'chill-zone': ChillZoneIcon,
}
