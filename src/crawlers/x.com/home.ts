import { GetPostsParams } from '../../types'
import { crawlPosts } from './crawl-posts'

export async function getPostsFromHome(params: GetPostsParams): Promise<void> {
  const urlPart = '/HomeTimeline'
  const getEntries = (jsonData: any) => {
    const timelineAddEntries = jsonData.data.home.home_timeline_urt.instructions.find(
      (instruction: any) => instruction.type === 'TimelineAddEntries'
    )
    return timelineAddEntries.entries
  }
  await crawlPosts(params, urlPart, getEntries)
}
