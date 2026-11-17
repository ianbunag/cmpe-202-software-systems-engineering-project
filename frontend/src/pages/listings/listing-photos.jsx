import {useEffect, useRef} from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {PHOTO_LIMITS} from './listing-form.js';

export default function ListingPhotos({files, error, onChange, onBlur}) {
    return (
        <Box>
            <TextField
                id="listing-photos"
                name="photos"
                label="Photos (optional)"
                type="file"
                fullWidth
                error={Boolean(error)}
                helperText={error || 'Up to 10 JPEG, PNG, or WebP photos, 5 MB each. New selections are added to the photos below.'}
                slotProps={{
                    inputLabel: {shrink: true},
                    htmlInput: {accept: PHOTO_LIMITS.types.join(','), multiple: true},
                }}
                onChange={(event) => {
                    onChange([...files, ...Array.from(event.target.files)]);
                    event.target.value = '';
                }}
                onBlur={onBlur}
            />
            {files.length > 0 && (
                <Grid container spacing={2} sx={{mt: 1}}>
                    {files.map((file, index) => (
                        <Grid key={`${file.name}-${index}`} size={{xs: 12, sm: 6, md: 4}}>
                            <Box sx={{p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2}}>
                                {PHOTO_LIMITS.types.includes(file.type) && file.size > 0 && file.size <= PHOTO_LIMITS.size && <PhotoPreview file={file}/>}
                                <Typography variant="body2" sx={{mt: 1, overflowWrap: 'anywhere'}}>{file.name}</Typography>
                                <Button
                                    type="button"
                                    size="small"
                                    aria-label={`Remove ${file.name}`}
                                    onClick={() => onChange(files.filter((_, photoIndex) => photoIndex !== index))}
                                >
                                    Remove
                                </Button>
                            </Box>
                        </Grid>
                    ))}
                </Grid>
            )}
        </Box>
    );
}

function PhotoPreview({file}) {
    const image = useRef(null);

    useEffect(() => {
        const url = URL.createObjectURL(file);
        image.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [file]);

    return <Box component="img" ref={image} alt={`Preview of ${file.name}`} sx={{width: '100%', height: 140, objectFit: 'cover', borderRadius: 1}}/>;
}
