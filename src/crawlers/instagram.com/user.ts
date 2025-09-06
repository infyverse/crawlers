import { GetPostsParams } from '../../types'
import { sendIframeMessage, waitForIframeLoading } from '../../utils/iframe'
import { PostDataExtractor, processPosts } from './process-posts'

export async function getPostsFromUser({ url, max = 10, callback }: GetPostsParams): Promise<void> {
  const selectors = {
    loginDetector: 'a[href="/direct/inbox/"',
    postLink: `a[href*="/p/"]`,
    reelLink: `a[href*="/reel/"]`,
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

  const userPostDataExtractor: PostDataExtractor = (edge: any) => {
    const postUrl = `https://instagram.com/p/${edge.node.code}`
    const userUrl = `https://instagram.com/${edge.node.user.username}`
    return {
      postUrl,
      userUrl,
      mediaData: edge.node,
    }
  }

  try {
    console.log('Waiting for iframe to load...')
    await waitForIframeLoading(iframe)
    console.log('Iframe loaded.')

    try {
      console.log('Checking for login status:', selectors.loginDetector)
      await sendIframeMessage(iframe, {
        message: 'waitForElement',
        selector: selectors.loginDetector,
        timeout: 5000, // 5 seconds timeout
      })
      console.log('User is logged in.')
    } catch (error) {
      throw new Error('Please login to instagram.com')
    }

    console.log('Waiting for post or reel link...')
    try {
      await Promise.race([
        sendIframeMessage(iframe, {
          message: 'waitForElement',
          selector: selectors.postLink,
        }),
        sendIframeMessage(iframe, {
          message: 'waitForElement',
          selector: selectors.reelLink,
        }),
      ])
      console.log('Post or reel link found.')
    } catch (error) {
      console.error('Could not find post or reel link.', error)
      throw error
    }

    console.log('Attempting to fetch initial posts with replayRequest...')
    const urlPart = '/graphql/query'
    try {
      const result = await sendIframeMessage(iframe, {
        message: 'replayRequest',
        url: urlPart,
        headers: {
          'X-Root-Field-Name': 'xdt_api__v1__feed__user_timeline_graphql_connection',
        },
        timeout: 10000,
      })

      if (result && result.response && result.response.text) {
        const jsonData = JSON.parse(result.response.text)
        const timeline = jsonData.data.xdt_api__v1__feed__user_timeline_graphql_connection
        if (timeline && timeline.edges && timeline.edges.length > 0) {
          const result = await processPosts({
            edges: timeline.edges,
            max,
            callback,
            seenPostIds,
            collectedPostsCount,
            extractPostData: userPostDataExtractor,
            url,
          })
          collectedPostsCount = result.collectedPostsCount
        } else {
          console.log('No initial posts found in replayRequest.')
        }
      }
    } catch (e: any) {
      console.log(
        'Initial replayRequest timed out. Assuming no posts or will rely on scrolling.',
        e.message
      )
    }

    while (collectedPostsCount < max) {
      console.log('Scrolling to the last post to load more...')
      await sendIframeMessage(iframe, {
        message: 'scrollTo',
        selector: `bottom`,
      })

      await new Promise((resolve) => setTimeout(resolve, 3000))

      const urlPart = '/graphql/query'
      let result
      try {
        result = await sendIframeMessage(iframe, {
          message: 'replayRequest',
          url: urlPart,
          headers: {
            'X-Root-Field-Name': 'xdt_api__v1__feed__user_timeline_graphql_connection',
          },
          timeout: 10000,
        })
      } catch (e: any) {
        console.log('replayRequest timed out. Assuming no more posts.', e.message)
        break
      }

      if (!result || !result.response || !result.response.text) {
        console.log('No more data from graphql query. Breaking loop.')
        break
      }

      const jsonData = JSON.parse(result.response.text)
      const timeline = jsonData.data.xdt_api__v1__feed__user_timeline_graphql_connection

      if (timeline && timeline.edges && timeline.edges.length > 0) {
        const result = await processPosts({
          edges: timeline.edges,
          max,
          callback,
          seenPostIds,
          collectedPostsCount,
          extractPostData: userPostDataExtractor,
          url,
        })
        collectedPostsCount = result.collectedPostsCount
        if (!result.foundNewPosts) {
          console.log('No new posts found in this batch. Breaking loop.')
          break
        }
      } else {
        console.log('Could not find timeline edges in the response. Breaking loop.')
        break
      }

      if (collectedPostsCount >= max) {
        console.log('Max posts collected.')
        await sendIframeMessage(iframe, {
          message: 'scrollTo',
          selector: `bottom`,
        })
        await new Promise((resolve) => setTimeout(resolve, 2000))
        break
      }

      await new Promise((resolve) => setTimeout(resolve, 2000))
    }
    console.log(`Finished collecting posts. Total: ${collectedPostsCount}`)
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
