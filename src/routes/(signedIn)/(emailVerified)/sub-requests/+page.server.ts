import { resolveSemester } from '#lib/data/collections.js'
import { subRequestService } from '#lib/server/subRequestService.js'
import { parsePagination } from '#lib/utils.js'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load = (async ({ url, depends }) => {
  depends('app:subRequests')
  const semesterId = resolveSemester(url.searchParams.get('semester'))
  const query = url.searchParams.get('query')
  if (query === null || query === '') {
    const { pageNum, limitVal, offsetVal } = parsePagination(url)

    try {
      return {
        page: pageNum,
        limit: limitVal,
        subRequests: await subRequestService.fetchSubRequests({
          semesterId,
          course: url.searchParams.get('course'),
          limit: limitVal,
          offset: offsetVal,
        }),
      }
    } catch (err: any) {
      console.error('[Load Error] sub-requests page load:', err)
      throw error(
        500,
        'Something went wrong while fetching sub requests. Please try again later.',
        {
          details: err.message || err.toString(),
          code: err.code || 'UNKNOWN',
        },
      )
    }
  } else {
    try {
      return {
        query,
        subRequests: await subRequestService.searchSubRequests(
          semesterId,
          query,
        ),
      }
    } catch (err: any) {
      console.error('[Search Error] sub-requests search load:', err)
      throw error(500, 'The search failed. Please try again later.', {
        details: err.message || err.toString(),
        code: err.code || 'UNKNOWN',
      })
    }
  }
}) satisfies PageServerLoad
