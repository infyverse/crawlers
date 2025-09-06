import { GetPostsParams } from '../../types'
import { getPostsFromHome } from './home'
import { getPostsFromUser } from './user'

export async function getPostsFromInstagram(params: GetPostsParams): Promise<void> {
  const { url } = params
  if (url.includes('instagram.com/')) {
    const path = new URL(url).pathname
    if (path === '/') {
      await getPostsFromHome(params)
    } else {
      await getPostsFromUser(params)
    }
  }
}
