import { GetPostsParams } from '../../types'
import { getPostsFromHome } from './home'
import { getPostsFromUser } from './user'

export async function getPostsFromX({ url, max = 10, callback }: GetPostsParams): Promise<void> {
  const urlObject = new URL(url)
  if (urlObject.pathname === '/home') {
    return getPostsFromHome({ url, max, callback })
  } else {
    return getPostsFromUser({ url, max, callback })
  }
}
