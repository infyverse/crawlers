import { Media, Post } from '../../types'

export const getPostFromTweet = (tweet: any, url: string): Post => {
  const user = tweet.core.user_results.result.core
  const postUrl = `https://x.com/${user.screen_name}/status/${tweet.rest_id}`
  const userUrl = `https://x.com/${user.screen_name}`

  const media: Media[] = []
  if (tweet.legacy.extended_entities && tweet.legacy.extended_entities.media) {
    for (const Media of tweet.legacy.extended_entities.media) {
      if (Media.media_url_https) {
        const mediumURL = new URL(Media.media_url_https)
        mediumURL.searchParams.set('name', 'medium')

        const largeURL = new URL(Media.media_url_https)
        largeURL.searchParams.set('name', 'large')

        if (Media.video_info) {
          const mpeg = Media.video_info.variants.find(
            (variant: any) => variant.content_type === 'application/x-mpegURL'
          )
          if (mpeg) {
            media.push({
              urls: [
                {
                  url: mpeg.url,
                  mimeType: mpeg.content_type,
                  poster: mediumURL.toString(),
                },
              ],
            })
          }
        } else {
          media.push({
            urls: [
              { url: mediumURL.toString(), mimeType: 'image/*' },
              { url: largeURL.toString(), mimeType: 'image/*' },
            ],
          })
        }
      }
    }
  }

  const newDate = new Date()

  const newPost: Post = {
    id: postUrl,
    url: postUrl,
    source: url,
    user: userUrl,
    media: media,
    createdAt: newDate,
    updatedAt: newDate,
  }
  return newPost
}
