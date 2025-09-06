import { GetPostsParams } from '../../types'
import { sendIframeMessage, waitForIframeLoading } from '../../utils/iframe'
import { PostDataExtractor, processPosts } from './process-posts'

export async function getPostsFromHome({ url, max = 10, callback }: GetPostsParams): Promise<void> {
  const selectors = {
    loginDetector: 'a[href="/direct/inbox/"',
    postContainer: 'article',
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

  function findKey(obj: any, key: string): any {
    let result = null
    if (obj instanceof Array) {
      for (let i = 0; i < obj.length; i++) {
        result = findKey(obj[i], key)
        if (result) {
          break
        }
      }
    } else if (typeof obj === 'object' && obj !== null) {
      if (obj.hasOwnProperty(key)) {
        return obj[key]
      }
      for (const k in obj) {
        if (obj.hasOwnProperty(k)) {
          result = findKey(obj[k], key)
          if (result) {
            break
          }
        }
      }
    }
    return result
  }

  const homePostDataExtractor: PostDataExtractor = (edge: any) => {
    if (!(edge.node && edge.node.media))
      return { postUrl: undefined, userUrl: undefined, mediaData: undefined }
    const postUrl = `https://instagram.com/p/${edge.node.media.code}`
    const userUrl = `https://instagram.com/${edge.node.media.user.username}`
    return {
      postUrl,
      userUrl,
      mediaData: edge.node.media,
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
        timeout: 5000,
      })
      console.log('User is logged in.')
    } catch (error) {
      throw new Error('Please login to instagram.com')
    }

    console.log('Waiting for posts:', selectors.postContainer)
    await sendIframeMessage(iframe, {
      message: 'waitForElement',
      selector: selectors.postContainer,
    })
    console.log('Posts found.')

    console.log('Fetching DOM to identify posts.')
    const dom = await sendIframeMessage(iframe, { message: 'getDOM' })
    console.log('DOM fetched.', dom)

    const parser = new DOMParser()
    const htmlDoc = parser.parseFromString(dom.html, 'text/html')
    const scripts = Array.from(htmlDoc.querySelectorAll('script'))
    const feedScript = scripts.find(
      (script) =>
        script.type === 'application/json' &&
        script.textContent?.includes('xdt_api__v1__feed__timeline__connection')
    )

    if (feedScript) {
      console.log('Found feedScript.')
      const data = JSON.parse(feedScript.textContent!)

      const timeline = findKey(data, 'xdt_api__v1__feed__timeline__connection')
      if (timeline && timeline.edges) {
        const result = await processPosts({
          edges: timeline.edges,
          max,
          callback,
          seenPostIds,
          collectedPostsCount,
          extractPostData: homePostDataExtractor,
          url,
        })
        collectedPostsCount = result.collectedPostsCount
      } else {
        console.log('Could not find timeline edges in script tag.')
      }
    } else {
      console.log('feedScript not found in initial DOM.')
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
            'X-Root-Field-Name': 'xdt_api__v1__feed__timeline__connection',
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
      const timeline = jsonData.data.xdt_api__v1__feed__timeline__connection

      if (timeline && timeline.edges && timeline.edges.length > 0) {
        const result = await processPosts({
          edges: timeline.edges,
          max,
          callback,
          seenPostIds,
          collectedPostsCount,
          extractPostData: homePostDataExtractor,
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
