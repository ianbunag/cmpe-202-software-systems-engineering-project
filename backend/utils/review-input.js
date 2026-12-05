export const MAX_COMMENT_LENGTH = 2000;

const REVIEW_FIELDS = new Set(['rating', 'comment']);

// The booking, listing, and author come from the URL and token, never from the body.
export function validateReviewRequest(body) {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return {review: null, errors: {body: 'Send the review as a JSON object.'}};
    }

    const errors = {};
    for (const name of Object.keys(body)) {
        if (!REVIEW_FIELDS.has(name)) errors[name] = 'This field is not supported.';
    }

    const {rating} = body;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Choose a rating from 1 to 5 stars.';

    const comment = typeof body.comment === 'string' ? body.comment.trim() : null;
    if (!comment) errors.comment = 'Write a few words about your stay.';
    else if (comment.length > MAX_COMMENT_LENGTH) errors.comment = `Keep your review to ${MAX_COMMENT_LENGTH} characters or fewer.`;

    if (Object.keys(errors).length) return {review: null, errors};
    return {review: {rating, comment}, errors};
}
