import { GetPostsParams, Post } from '../../types'
import { sendIframeMessage, waitForIframeLoading } from '../../utils/iframe'
import { getPostFromTweet } from './utils'

export async function crawlPosts(
  { url, max = 10, callback }: GetPostsParams,
  urlPart: string,
  getEntries: (jsonData: any) => any[]
): Promise<void> {
  const selector = {
    loginDetector: 'a[aria-label="Profile"]',
    postContainer: 'section article a',
  }

  const iframe = document.createElement('iframe')
  iframe.src = url
  iframe.style.width = '700px'
  iframe.style.height = '100vh'
  iframe.style.position = 'fixed'
  iframe.style.top = '0px'
  iframe.style.zIndex = '-1'
  iframe.style.opacity = '0'
  iframe.style.border = '1px solid #ccc'
  document.body.appendChild(iframe)

  const seenPostIds = new Set<string>()
  let collectedPostsCount = 0
  let consecutiveEmptyFetches = 0

  try {
    console.log('Waiting for iframe to load...')
    await waitForIframeLoading(iframe)
    console.log('Iframe loaded.')

    try {
      await sendIframeMessage(iframe, {
        message: 'waitForElement',
        selector: selector.loginDetector,
        timeout: 5000,
      })
    } catch (error) {
      throw new Error('Please login to x.com')
    }

    console.log('Waiting for post container:', selector.postContainer)
    await sendIframeMessage(iframe, {
      message: 'waitForElement',
      selector: selector.postContainer,
    })
    console.log('Post container found.')

    while (collectedPostsCount < max) {
      console.log('Waiting for posts data...')
      const result = await sendIframeMessage(iframe, {
        message: 'replayRequest',
        url: urlPart,
      })

      const jsonData = JSON.parse(result.response.text)
      const entries = getEntries(jsonData)

      if (!entries || entries.length === 0) {
        console.log('No more entries found. Stopping.')
        break
      }

      const posts: Post[] = []
      for (const entry of entries) {
        if (collectedPostsCount >= max) break
        if (entry.content.itemContent && entry.content.itemContent.itemType === 'TimelineTweet') {
          let tweet = entry.content.itemContent.tweet_results.result
          if (tweet && tweet.legacy && tweet.legacy.retweeted_status_result) {
            tweet = tweet.legacy.retweeted_status_result.result
          } else if (tweet && tweet.quoted_status_result) {
            tweet = tweet.quoted_status_result.result
          }
          if (!tweet || !tweet.core || !tweet.core.user_results) continue

          const user = tweet.core.user_results.result.core
          const postUrl = `https://x.com/${user.screen_name}/status/${tweet.rest_id}`

          if (seenPostIds.has(postUrl)) continue
          seenPostIds.add(postUrl)

          const newPost = getPostFromTweet(tweet, url)
          if (newPost.media && newPost.media.length > 0) {
            posts.push(newPost)
            collectedPostsCount++
          }
        } else if (entry.content.items && entry.content.displayType === 'VerticalConversation') {
          const tweet = entry.content.items[0].item.itemContent.tweet_results.result

          if (!tweet || !tweet.core || !tweet.core.user_results) continue

          const user = tweet.core.user_results.result.core
          const postUrl = `https://x.com/${user.screen_name}/status/${tweet.rest_id}`

          if (seenPostIds.has(postUrl)) continue
          seenPostIds.add(postUrl)

          const newPost = getPostFromTweet(tweet, url)
          if (newPost.media && newPost.media.length > 0) {
            posts.push(newPost)
            collectedPostsCount++
          }
        }
      }

      if (posts.length > 0) {
        consecutiveEmptyFetches = 0
        if (callback) {
          await callback(posts)
        }
        console.log(
          `Collected ${posts.length} posts in this batch. Total collected: ${collectedPostsCount}`
        )
      } else {
        consecutiveEmptyFetches++
        console.log('No new posts found in this batch. May have reached the end.')
      }

      if (collectedPostsCount < max && consecutiveEmptyFetches < 3) {
        console.log('No new posts found in this batch. May have reached the end.')
        if (consecutiveEmptyFetches >= 3) {
          console.log('Stopping crawl due to multiple consecutive empty fetches.')
          break
        }
      }

      console.log('Scrolling to fetch more posts...')
      await sendIframeMessage(iframe, {
        message: 'scrollTo',
        selector: `bottom`,
      })
      // Wait for network and rendering
      await new Promise((resolve) => setTimeout(resolve, 3000))
    }

    console.log(`Finished crawling. Collected a total of ${collectedPostsCount} posts.`)
  } catch (error: any) {
    console.error('Error:', error.message, error.stack)
    throw error // Re-throw the error
  } finally {
    // Clean up: remove the iframe
    if (iframe && iframe.parentNode) {
      iframe.parentNode.removeChild(iframe)
      // console.log('Iframe removed.')
    }
  }
}
