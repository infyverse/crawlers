import { GetPostsParams, Post } from '../../types'
import { sendIframeMessage, waitForIframeLoading } from '../../utils/iframe'
import { changeBase } from '../../utils/url'

export async function getPostsFromMidjourney({
  url,
  max = 10,
  callback,
}: GetPostsParams): Promise<void> {
  const selectors = {
    postContainer: 'div[class*="jobCard"]',
    postLink: 'a[href*="/jobs/"]',
    image: 'a img',
    video: 'a video',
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
  let previousCollectedPostsCount = -1

  try {
    console.log('Waiting for iframe to load...')
    await waitForIframeLoading(iframe)
    console.log('Iframe loaded.')

    while (collectedPostsCount < max) {
      console.log('Waiting for posts:', selectors.postContainer)
      await sendIframeMessage(iframe, {
        message: 'waitForElement',
        selector: selectors.postContainer,
      })
      console.log('Posts found.')

      console.log('Fetching DOM to identify posts.')
      const dom = await sendIframeMessage(iframe, { message: 'getDOM' })
      console.log('DOM fetched.')

      const parser = new DOMParser()
      const iframeDoc = parser.parseFromString(dom.html, 'text/html')
      const postContainers = iframeDoc.querySelectorAll(selectors.postContainer)
      console.log(`Found ${postContainers.length} posts in current view.`)

      const currentBatchPosts: Post[] = []

      for (const postContainer of Array.from(postContainers)) {
        if (collectedPostsCount >= max) break

        const linkElement = (postContainer as HTMLElement).querySelector<HTMLAnchorElement>(
          selectors.postLink
        )
        if (!linkElement) continue

        const postUrl = changeBase(linkElement.href, url)
        if (seenPostIds.has(postUrl)) continue

        seenPostIds.add(postUrl)

        const postSelector = `${selectors.postContainer}:has(a[href*="${
          new URL(postUrl).pathname
        }"])`
        await sendIframeMessage(iframe, {
          message: 'scrollTo',
          selector: postSelector,
        })

        await sendIframeMessage(iframe, {
          message: 'waitForElement',
          selector: `${postSelector} ${selectors.image}`,
        })

        await sendIframeMessage(iframe, {
          message: 'waitForElement',
          selector: `${postSelector} ${selectors.video}`,
        })

        const dom = await sendIframeMessage(iframe, { message: 'getDOM' })
        const parser = new DOMParser()
        const iframeDoc = parser.parseFromString(dom.html, 'text/html')
        const updatedPostContainer = iframeDoc.querySelector(postSelector)

        if (!updatedPostContainer) continue

        const media: Post['media'] = []
        const imageElement = (updatedPostContainer as HTMLElement).querySelector<HTMLImageElement>(
          selectors.image
        )
        const videoElement = (updatedPostContainer as HTMLElement).querySelector<HTMLVideoElement>(
          selectors.video
        )

        if (videoElement && videoElement.src) {
          media.push({
            urls: [
              {
                url: videoElement.src,
                mimeType: 'video/*',
                poster: imageElement ? imageElement.src : undefined,
              },
            ],
          })
        }

        if (media.length > 0) {
          const newDate = new Date()
          const newPost: Post = {
            id: postUrl,
            url: postUrl,
            source: url,
            media: media,
            createdAt: newDate,
            updatedAt: newDate,
          }
          currentBatchPosts.push(newPost)
          collectedPostsCount++
        }
      }

      if (currentBatchPosts.length > 0 && callback) {
        await callback(currentBatchPosts)
      }

      if (collectedPostsCount >= max) {
        console.log(`Reached maximum posts (${max}). Stopping.`)
        break
      }

      if (collectedPostsCount === previousCollectedPostsCount) {
        console.log('No new posts found in this iteration. Stopping to prevent infinite loop.')
        break
      }
      previousCollectedPostsCount = collectedPostsCount

      console.log('Scrolling to the last post to load more...')
      await sendIframeMessage(iframe, {
        message: 'scrollTo',
        selector: `bottom`,
      })
      await new Promise((resolve) => setTimeout(resolve, 5000)) // Wait for new posts to load
    }
  } catch (error: any) {
    console.error('Error:', error.message, error.stack)
    throw error
  } finally {
    if (iframe && iframe.parentNode) {
      iframe.parentNode.removeChild(iframe)
      console.log('Iframe removed.')
    }
  }
}
