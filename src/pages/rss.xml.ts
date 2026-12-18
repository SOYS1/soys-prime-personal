import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { withBase } from '../lib/paths';


export async function GET(context) {
  const posts = (await getCollection('posts'))
    .filter((post) => post.data.status === 'published')
    .sort((a, b) => b.data.created.getTime() - a.data.created.getTime());
  return rss({
    title: 'soys',
    description: '个人知识库',
    customData: '<language>zh-CN</language>',
    site: new URL(withBase('/'), context.site).href,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description ?? '',
      pubDate: post.data.created,
      link: withBase(`/posts/${post.id}/`),
    })),
  });
}
