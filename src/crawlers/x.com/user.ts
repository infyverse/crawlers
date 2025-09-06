import { GetPostsParams } from '../../types'
import { crawlPosts } from './crawl-posts'

export async function getPostsFromUser(params: GetPostsParams): Promise<void> {
  const urlPart = '/UserTweets'
  const getEntries = (jsonData: any) => {
    const timelineAddEntries = jsonData.data.user.result.timeline.timeline.instructions.find(
      (instruction: any) => instruction.type === 'TimelineAddEntries'
    )
    return timelineAddEntries.entries
  }
  await crawlPosts(params, urlPart, getEntries)
}
