import { getPostsFromInstagram } from './crawlers/instagram.com/get-posts'
import { getPostsFromMidjourney } from './crawlers/midjourney.com/get-posts'
import { getPostsFromX } from './crawlers/x.com/get-posts'
import { GetPostsParams } from './types'

const crawlers: any[] = [
  {
    name: 'X Crawler',
    description: 'Crawls posts on x.com',
    hostname: 'x.com',
    paths: ['/home', '/:username'],
    paramsSchema: {
      url: { type: 'string', description: 'The URL to crawl' },
      max: { type: 'number', description: 'Max number of posts to crawl' },
      callback: { type: 'function', description: 'Posts callback' },
    },
    callback: async (args: GetPostsParams) => {
      console.log('[Crawler]:', args)
      await getPostsFromX(args)
      return true
    },
    tags: ['Post Crawl'],
  },
  {
    name: 'Instagram Crawler',
    description: 'Crawls posts on instagram.com',
    hostname: 'instagram.com',
    paths: ['/', '/:username'],
    paramsSchema: {
      url: { type: 'string', description: 'The URL to crawl' },
      max: { type: 'number', description: 'Max number of posts to crawl' },
      callback: { type: 'function', description: 'Posts callback' },
    },
    callback: async (args: GetPostsParams) => {
      console.log('[Crawler]:', args)
      await getPostsFromInstagram(args)
      return true
    },
    tags: ['Post Crawl'],
  },
  {
    name: 'Midjourney Crawler',
    description: 'Crawls posts on midjourney.com',
    hostname: 'midjourney.com',
    paths: ['/explore'],
    paramsSchema: {
      url: { type: 'string', description: 'The URL to crawl' },
      max: { type: 'number', description: 'Max number of posts to crawl' },
      callback: { type: 'function', description: 'Posts callback' },
    },
    callback: async (args: GetPostsParams) => {
      console.log('[Crawler]:', args)
      await getPostsFromMidjourney(args)
      return true
    },
    tags: ['Post Crawl'],
  },
]

export default crawlers
