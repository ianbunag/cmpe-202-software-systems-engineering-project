import {useEffect, useState} from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {apiFetch} from '../../services/api.js';

export default function RentalPhotos({name, photos, autoPlay = false}) {
    const [selected, setSelected] = useState(0);
    const [manuallySelected, setManuallySelected] = useState(false);

    useEffect(() => {
        if (!autoPlay || manuallySelected || photos.length < 2) return undefined;
        const timer = setInterval(() => {
            setSelected(index => (index + 1) % photos.length);
        }, 3000);
        return () => clearInterval(timer);
    }, [autoPlay, manuallySelected, photos.length]);

    function selectPhoto(index) {
        setManuallySelected(true);
        setSelected(index);
    }

    return (
        <Box>
            <Box sx={{position: 'relative', aspectRatio: '4 / 3', borderRadius: 2, overflow: 'hidden', bgcolor: 'action.hover'}}>
                {photos.length ? photos.map((photo, index) => (
                    <Box
                        key={photo.id}
                        aria-hidden={index !== selected}
                        sx={{
                            position: 'absolute', inset: 0,
                            opacity: index === selected ? 1 : 0,
                            transition: 'opacity 700ms ease-in-out',
                            '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                        }}
                    >
                        <AuthenticatedImage url={photo.url} alt={`${name}, photo ${index + 1} of ${photos.length}`}/>
                    </Box>
                )) : <EmptyPhoto/>}
            </Box>
            {photos.length > 1 && (
                <Stack direction="row" spacing={1} sx={{mt: 1, overflowX: 'auto'}}>
                    {photos.map((thumbnail, index) => (
                        <ButtonBase
                            key={thumbnail.id}
                            onClick={() => selectPhoto(index)}
                            aria-label={`Show photo ${index + 1}`}
                            aria-pressed={index === selected}
                            sx={{
                                width: 48, height: 36, flexShrink: 0, borderRadius: 1, overflow: 'hidden',
                                outline: index === selected ? 2 : 0, outlineColor: 'primary.main', outlineOffset: 1,
                            }}
                        >
                            <AuthenticatedImage url={thumbnail.url} alt=""/>
                        </ButtonBase>
                    ))}
                </Stack>
            )}
        </Box>
    );
}

// Photo endpoints require the bearer token, which <img src> cannot send, so bytes are fetched and shown as object URLs.
function AuthenticatedImage({url, alt}) {
    const [source, setSource] = useState({url: null, objectUrl: null, failed: false});

    useEffect(() => {
        let objectUrl = null;
        let active = true;
        apiFetch(url)
            .then((response) => {
                if (!response.ok) throw new Error('Photo request failed');
                return response.blob();
            })
            .then((blob) => {
                if (!active) return;
                objectUrl = URL.createObjectURL(blob);
                setSource({url, objectUrl, failed: false});
            })
            .catch(() => active && setSource({url, objectUrl: null, failed: true}));
        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [url]);

    if (source.url !== url) return null;
    if (source.failed) return <EmptyPhoto message="Photo unavailable"/>;
    return <Box component="img" src={source.objectUrl} alt={alt} sx={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}/>;
}

function EmptyPhoto({message = 'No photos yet'}) {
    return (
        <Box sx={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Typography variant="caption" color="text.secondary">{message}</Typography>
        </Box>
    );
}
