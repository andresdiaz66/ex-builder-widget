import esriId from 'esri/identity/IdentityManager'
import { SERVICE_URL } from '../config'


export const asegurarCredencial = async (): Promise<void> => {
  await esriId.getCredential(SERVICE_URL)
}
