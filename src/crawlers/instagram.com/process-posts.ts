import { Post, Media } from '../../types'

export type PostDataExtractor = (edge: any) => {
  postUrl: string
  userUrl: string
  mediaData: any
}

export async function processPosts({
  edges,
  max,
  callback,
  seenPostIds,
  collectedPostsCount,
  extractPostData,
  url,
}: {
  edges: any[]
  max: number
  callback: (posts: Post[]) => Promise<void>
  seenPostIds: Set<string>
  collectedPostsCount: number
  extractPostData: PostDataExtractor
  url: string
}): Promise<{ collectedPostsCount: number; foundNewPosts: boolean }> {
  const posts: Post[] = []
  for (const edge of edges) {
    if (collectedPostsCount >= max) break

    const { postUrl, userUrl, mediaData } = extractPostData(edge)

    if (!mediaData) continue

    if (seenPostIds.has(postUrl)) continue
    seenPostIds.add(postUrl)

    const media: Media[] = []
    const { carousel_media, image_versions2, video_versions } = mediaData

    if (carousel_media) {
      for (const item of carousel_media) {
        const { image_versions2: item_image_versions2, video_versions: item_video_versions } = item
        if (item_video_versions) {
          media.push({
            urls: [
              {
                url: item_video_versions[0].url,
                mimeType: 'video/*',
                width: item_video_versions[0].width,
                height: item_video_versions[0].height,
              },
            ],
          })
        } else if (item_image_versions2) {
          const urls: Media['urls'] = []
          const { candidates } = item_image_versions2
          if (candidates[2]) {
            urls.push({
              url: candidates[2].url,
              mimeType: 'image/*',
              width: candidates[2].width,
              height: candidates[2].height,
            })
          }
          if (candidates[0]) {
            urls.push({
              url: candidates[0].url,
              mimeType: 'image/*',
              width: candidates[0].width,
              height: candidates[0].height,
            })
          }
          media.push({ urls })
        }
      }
    } else if (video_versions) {
      media.push({
        urls: [
          {
            url: video_versions[0].url,
            mimeType: 'video/*',
            width: video_versions[0].width,
            height: video_versions[0].height,
          },
        ],
      })
    } else if (image_versions2) {
      const urls: Media['urls'] = []
      const { candidates } = image_versions2
      if (candidates[2]) {
        urls.push({
          url: candidates[2].url,
          mimeType: 'image/*',
          width: candidates[2].width,
          height: candidates[2].height,
        })
      }
      if (candidates[0]) {
        urls.push({
          url: candidates[0].url,
          mimeType: 'image/*',
          width: candidates[0].width,
          height: candidates[0].height,
        })
      }
      media.push({ urls })
    }

    const newDate = new Date()
    const newPost: Post = {
      id: postUrl,
      url: postUrl,
      source: url,
      user: userUrl,
      media,
      createdAt: newDate,
      updatedAt: newDate,
    }
    posts.push(newPost)
    collectedPostsCount++
  }

  if (posts.length > 0) {
    if (callback) {
      await callback(posts)
    }
    console.log(`Collected ${posts.length} new posts.`)
    return { collectedPostsCount, foundNewPosts: true }
  }
  return { collectedPostsCount, foundNewPosts: false }
}
