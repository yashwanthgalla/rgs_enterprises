from django.utils.cache import patch_cache_control, patch_vary_headers


def private_api_responses(get_response):
    def middleware(request):
        response = get_response(request)
        if request.path.startswith('/api/'):
            patch_cache_control(response, private=True, no_store=True)
            patch_vary_headers(response, ('Authorization',))
        return response
    return middleware
